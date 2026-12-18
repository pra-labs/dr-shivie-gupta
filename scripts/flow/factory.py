#!/usr/bin/env python3
"""Hands-off reel factory for the "flow" video style.

Reads hand-written reel scripts (data/flow-scripts/<batch>/*.json), then for every script that is not
finished yet:

  1. Illustrated scene plates -> free Colab T4 (SDXL, scripts/colab/gen_plates.py), several videos per
     Colab session. Plates are streamed back through stdout (Colab's file API cannot see the kernel FS).
  2. Voice (Voice Studio, HC voice), timeline, Remotion render and measured self-checks ->
     scripts/create-flow-reel.mjs (local Mac).
  3. State + summary -> output/flow-batch/state.json and output/flow-batch/summary.md

The Colab producer thread and the local render loop overlap, so renders start as soon as the first
plates land. The factory never posts anything anywhere.

Usage
  python3 scripts/flow/factory.py                         # everything pending in the default batch
  python3 scripts/flow/factory.py --limit 5               # first 5 pending scripts
  python3 scripts/flow/factory.py --only 11,12,13         # slug prefixes
  python3 scripts/flow/factory.py --no-colab              # reuse plates already on disk
  python3 scripts/flow/factory.py --dry-run               # show the plan, change nothing
  python3 scripts/flow/factory.py --retry-failed          # include scripts marked failed before
  python3 scripts/flow/factory.py --adopt-only            # just mark already-rendered videos as done

Zero-cost rules: Colab T4 only (never a paid accelerator, never high-RAM), session always stopped,
Voice Studio is the only TTS, no cloud APIs.
"""
from __future__ import annotations

import argparse
import atexit
import base64
import json
import os
import queue
import random
import shutil
import signal
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FLOW_DIR = ROOT / "output" / "flow-batch"
LOG_DIR = FLOW_DIR / "_logs"
WORK_DIR = FLOW_DIR / "_work"
STATE_PATH = FLOW_DIR / "state.json"
LOCK_PATH = FLOW_DIR / ".factory.lock"
COLAB = os.environ.get("COLAB_BIN") or str(Path.home() / ".local" / "bin" / "colab")
VOICE_URL = os.environ.get("VOICE_STUDIO_URL", "http://127.0.0.1:3900").rstrip("/")

_state_lock = threading.RLock()
_active_sessions: set[str] = set()


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


# --------------------------------------------------------------------------- state
def load_state() -> dict:
    try:
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_state(state: dict) -> None:
    with _state_lock:  # serialises the dump too, so parallel workers never race on the dict
        FLOW_DIR.mkdir(parents=True, exist_ok=True)
        tmp = STATE_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(STATE_PATH)


def set_status(state: dict, slug: str, **fields) -> None:
    with _state_lock:
        entry = state.setdefault(slug, {})
        entry.update(fields)
        entry["updatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%S")
        save_state(state)


# --------------------------------------------------------------------------- lock / cleanup
def acquire_lock() -> None:
    FLOW_DIR.mkdir(parents=True, exist_ok=True)
    if LOCK_PATH.exists():
        try:
            pid = int(LOCK_PATH.read_text().strip())
            os.kill(pid, 0)
            sys.exit(f"Another factory is running (pid {pid}). Remove {LOCK_PATH} if that is wrong.")
        except (ValueError, ProcessLookupError, PermissionError):
            pass  # stale lock
    LOCK_PATH.write_text(str(os.getpid()))


def release_lock() -> None:
    try:
        if LOCK_PATH.exists() and LOCK_PATH.read_text().strip() == str(os.getpid()):
            LOCK_PATH.unlink()
    except OSError:
        pass


def stop_sessions() -> None:
    for name in list(_active_sessions):
        subprocess.run([COLAB, "stop", "-s", name], capture_output=True, timeout=90)
        _active_sessions.discard(name)


def _on_signal(signum, _frame) -> None:
    log(f"signal {signum}: stopping Colab sessions and exiting")
    stop_sessions()
    release_lock()
    os._exit(130)


# --------------------------------------------------------------------------- scripts
def load_scripts(scripts_dir: Path) -> list[dict]:
    items = []
    for p in sorted(scripts_dir.glob("*.json")):
        spec = json.loads(p.read_text(encoding="utf-8"))
        prompts = spec.get("scenePrompts") or []
        if not prompts or not spec.get("beats"):
            log(f"skip {p.name}: needs scenePrompts[] and beats[]")
            continue
        items.append({"slug": p.stem, "path": p, "pillar": spec["pillar"], "topic": spec["topic"], "prompts": prompts})
    return items


def plates_ready(item: dict) -> bool:
    d = FLOW_DIR / item["slug"]
    return all((d / f"plate-{i:02d}.png").is_file() and (d / f"plate-{i:02d}.png").stat().st_size > 10_000 for i in range(len(item["prompts"])))


def adopt_existing(items: list[dict], state: dict) -> int:
    """Mark scripts as done when a PASS run with the same topic and flow plates already exists."""
    runs = ROOT / "output" / "runs"
    topics = {i["topic"]: i["slug"] for i in items}
    adopted = 0
    for run in sorted(runs.glob("*/"), reverse=True):
        try:
            ev = json.loads((run / "self-evaluation.json").read_text(encoding="utf-8"))
            man = json.loads((run / "manifest.json").read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        slug = topics.get(man.get("topic"))
        if not slug or "plateHashes" not in man:  # only flow-style runs
            continue
        if ev.get("verdict") == "PASS" and state.get(slug, {}).get("status") != "done":
            set_status(state, slug, status="done", run=str(run.relative_to(ROOT)), durationSec=ev.get("durationSec"), adopted=True)
            adopted += 1
    return adopted


# --------------------------------------------------------------------------- colab plates
def flow_style() -> tuple[str, str]:
    out = subprocess.run(
        ["node", "--input-type=module", "-e",
         "import {FLOW_STYLE as s, FLOW_NEGATIVE as n} from './scripts/flow/plates.mjs'; console.log(JSON.stringify({s,n}))"],
        cwd=ROOT, capture_output=True, text=True, check=True).stdout
    d = json.loads(out)
    return d["s"], d["n"]


def to_png(jpg: Path, png: Path) -> None:
    ffmpeg = shutil.which("ffmpeg") or "/opt/homebrew/bin/ffmpeg"
    subprocess.run([ffmpeg, "-v", "error", "-y", "-i", str(jpg), str(png)], check=True)
    jpg.unlink(missing_ok=True)


def colab_batch(batch: list[dict], attempt: int, style: str, negative: str) -> None:
    """One Colab session for several videos. Plates are written to disk as they stream in."""
    index = [(it["slug"], i) for it in batch for i in range(len(it["prompts"]))]
    prompts = [p for it in batch for p in it["prompts"]]
    cfg = {"style": style, "negative": negative, "prompts": prompts, "seedBase": random.randint(1000, 900_000),
           "width": 768, "height": 1344, "steps": 28, "guidance": 6.5}
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    gen = (ROOT / "scripts" / "colab" / "gen_plates.py").read_text(encoding="utf-8")
    script = WORK_DIR / f"colab-{int(time.time())}.py"
    script.write_text("CFG_JSON = " + repr(json.dumps(cfg, ensure_ascii=False)) + "\n" + gen, encoding="utf-8")

    session = f"flow-{os.getpid()}-{int(time.time()) % 100000}"
    logf = LOG_DIR / f"colab-{session}.log"
    log(f"Colab: {len(prompts)} plates for {len(batch)} videos (attempt {attempt}) -> session {session}")
    try:
        new = subprocess.run([COLAB, "new", "-s", session, "--gpu", "T4"], capture_output=True, text=True, timeout=240)
        if new.returncode != 0:
            raise RuntimeError(f"colab new failed: {(new.stdout + new.stderr)[-400:]}")
        _active_sessions.add(session)
        proc = subprocess.Popen([COLAB, "exec", "-s", session, "--timeout", "180", "-f", str(script)],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")
        got = 0
        with open(logf, "w", encoding="utf-8") as lf:
            for line in proc.stdout:  # type: ignore[union-attr]
                if line.startswith("PLATE_JPG_B64|"):
                    _, idx, data = line.rstrip("\n").split("|", 2)
                    slug, i = index[int(idx)]
                    d = FLOW_DIR / slug
                    d.mkdir(parents=True, exist_ok=True)
                    jpg = d / f"plate-{i:02d}.jpg"
                    jpg.write_bytes(base64.b64decode(data))
                    to_png(jpg, d / f"plate-{i:02d}.png")
                    got += 1
                    lf.write(f"plate {idx} -> {slug}/{i}\n")
                elif "working…" not in line:
                    lf.write(line[:400])
        rc = proc.wait()
        log(f"Colab session finished rc={rc}, plates received: {got}/{len(prompts)} (log: {logf.name})")
    finally:
        subprocess.run([COLAB, "stop", "-s", session], capture_output=True, timeout=90)
        _active_sessions.discard(session)
        script.unlink(missing_ok=True)


def producer(pending: list[dict], batch_videos: int, retries: int, ready_q: "queue.Queue", no_colab: bool) -> None:
    try:
        style, negative = flow_style() if not no_colab else ("", "")
        todo = [it for it in pending if not plates_ready(it)]
        for it in pending:
            if plates_ready(it):
                ready_q.put(it)
        for start in range(0, len(todo), batch_videos):
            batch = todo[start:start + batch_videos]
            for attempt in range(1, retries + 2):
                need = [it for it in batch if not plates_ready(it)]
                if not need:
                    break
                if no_colab:
                    log(f"--no-colab: missing plates for {[n['slug'] for n in need]}")
                    break
                try:
                    colab_batch(need, attempt, style, negative)
                except Exception as exc:  # noqa: BLE001 - keep the factory alive, retry later
                    log(f"Colab batch error: {exc}")
                    time.sleep(20)
            for it in batch:
                if plates_ready(it):
                    ready_q.put(it)
                else:
                    ready_q.put({"failed_plates": it})
    finally:
        ready_q.put(None)


# --------------------------------------------------------------------------- render
def render(item: dict, voice: str, seg_sec: float, rerender: bool = False) -> dict:
    cmd = ["node", "scripts/create-flow-reel.mjs", "--pillar", item["pillar"], "--topic", item["topic"], "--voice", voice,
           "--spec-file", str(item["path"].relative_to(ROOT)), "--plates-dir", str((FLOW_DIR / item["slug"]).relative_to(ROOT)),
           "--segment-sec", str(seg_sec)]
    if rerender:
        cmd.append("--rerender")  # same script again: ignore its own earlier runs in the duplicate/similarity gates
    logf = LOG_DIR / f"{item['slug']}.log"
    with open(logf, "w", encoding="utf-8") as lf:
        proc = subprocess.run(cmd, cwd=ROOT, stdout=lf, stderr=subprocess.STDOUT, timeout=45 * 60)
    text = logf.read_text(encoding="utf-8", errors="replace")
    run = None
    for line in text.splitlines():
        if "Run Directory:" in line:
            run = Path(line.split("Run Directory:", 1)[1].strip())
    result = {"rc": proc.returncode, "log": str(logf.relative_to(ROOT))}
    if run and (run / "self-evaluation.json").is_file():
        ev = json.loads((run / "self-evaluation.json").read_text(encoding="utf-8"))
        result.update(run=str(run.relative_to(ROOT)), verdict=ev.get("verdict"), durationSec=ev.get("durationSec"),
                      loudnessLufs=(ev.get("measured") or {}).get("loudnessLufs"),
                      failedChecks=[k for k, v in (ev.get("checks") or {}).items() if v is False])
    return result


def look_mtime() -> float:
    """Newest edit time of the FlowReel look (Remotion flow components + the timeline builder)."""
    files = list((ROOT / "remotion" / "src" / "flow").glob("*.tsx")) + [ROOT / "scripts" / "create-flow-reel.mjs"]
    return max(f.stat().st_mtime for f in files if f.exists())


def stale_look(entry: dict, since: float) -> bool:
    run = entry.get("run")
    mp4 = ROOT / run / "reel.mp4" if run else None
    return bool(mp4 and mp4.is_file() and mp4.stat().st_mtime < since)


def retire_old_video(old_run: str | None, new_run: str | None) -> None:
    """After a successful re-render the superseded reel.mp4 (old look) is removed; its spec/plates stay."""
    if old_run and new_run and old_run != new_run:
        (ROOT / old_run / "reel.mp4").unlink(missing_ok=True)


def worker(q: "queue.Queue", state: dict, voice: str, seg_sec: float, rerender: bool, results: dict) -> None:
    """Render worker. Several run in parallel; each render has its own run dir, public dir and bundle."""
    while True:
        job = q.get()
        if job is None:
            q.put(None)  # let sibling workers see the sentinel too
            return
        if "failed_plates" in job:
            slug = job["failed_plates"]["slug"]
            set_status(state, slug, status="failed", error="plates missing after Colab retries")
            log(f"FAILED {slug}: plates missing")
            continue
        slug = job["slug"]
        old_run = state.get(slug, {}).get("run")
        for attempt in (1, 2):  # one automatic retry after a failure, forced to --rerender (own failed run is excluded)
            log(f"render {slug}" + (" (retry)" if attempt == 2 else ""))
            set_status(state, slug, status="rendering", attempt=attempt)
            try:
                res = render(job, voice, seg_sec, rerender or attempt == 2)
            except subprocess.TimeoutExpired:
                res = {"rc": -1, "verdict": "TIMEOUT"}
            ok = res.get("rc") == 0 and res.get("verdict") == "PASS"
            set_status(state, slug, status="done" if ok else "failed", **res)
            log(f"{'DONE  ' if ok else 'FAILED'} {slug} {res.get('durationSec', '')}s {res.get('failedChecks', '')}")
            if ok:
                if rerender:
                    retire_old_video(old_run, res.get("run"))
                break
            if attempt == 1:
                log(f"retrying {slug} once; reason: rc={res.get('rc')} verdict={res.get('verdict')} failed={res.get('failedChecks')}")
        results[slug] = state[slug].get("status")


def write_summary(items: list[dict], state: dict) -> Path:
    rows = ["| # | video | pillar | status | sec | LUFS | run |", "|---|---|---|---|---|---|---|"]
    for n, it in enumerate(items, 1):
        s = state.get(it["slug"], {})
        rows.append(f"| {n} | {it['slug']} | {it['pillar']} | {s.get('status', 'pending')}"
                    f"{' (' + ','.join(s['failedChecks']) + ')' if s.get('failedChecks') else ''} | "
                    f"{round(s['durationSec'], 1) if s.get('durationSec') else ''} | {s.get('loudnessLufs', '')} | {s.get('run', '')} |")
    out = FLOW_DIR / "summary.md"
    done = sum(1 for it in items if state.get(it["slug"], {}).get("status") == "done")
    out.write_text(f"# Flow batch summary\n\n{done}/{len(items)} done. Each run folder has reel.mp4, cover.jpg and "
                   f"social-publish.txt (nothing is posted automatically).\n\n" + "\n".join(rows) + "\n", encoding="utf-8")
    return out


# --------------------------------------------------------------------------- preflight
def preflight(no_colab: bool, voice: str) -> None:
    problems = []
    for tool in ("node", "ffmpeg", "ffprobe"):
        if not (shutil.which(tool) or (Path("/opt/homebrew/bin") / tool).exists()):
            problems.append(f"missing {tool}")
    try:
        with urllib.request.urlopen(f"{VOICE_URL}/profiles", timeout=8) as r:
            profiles = json.loads(r.read())
        if voice == "HC" and not any(p.get("id") == "88505d89" for p in profiles):
            problems.append("Voice Studio has no Hindi Companion (88505d89) profile")
    except Exception as exc:  # noqa: BLE001
        problems.append(f"Voice Studio not reachable at {VOICE_URL}: {exc}")
    if not no_colab:
        r = subprocess.run([COLAB, "usage"], capture_output=True, text=True, timeout=60)
        if r.returncode != 0:
            problems.append(f"colab CLI not ready (run `colab usage`): {(r.stdout + r.stderr)[-200:]}")
    if problems:
        sys.exit("Preflight failed:\n  - " + "\n  - ".join(problems))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--scripts-dir", default="data/flow-scripts/batch-2026-12")
    ap.add_argument("--voice", default="HC")
    ap.add_argument("--segment-sec", type=float, default=6.0, help="6.0 => 5 scenes for a 25-30s reel")
    ap.add_argument("--batch-videos", type=int, default=5, help="videos per Colab session (5 plates each)")
    ap.add_argument("--colab-retries", type=int, default=2)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--only", default="", help="comma separated slug prefixes")
    ap.add_argument("--no-colab", action="store_true")
    ap.add_argument("--retry-failed", action="store_true")
    ap.add_argument("--workers", type=int, default=2, help="parallel local render workers (Colab stays at one session)")
    ap.add_argument("--restyle", action="store_true", help="re-render finished videos rendered before the latest FlowReel look change")
    ap.add_argument("--skip-validate", action="store_true")
    ap.add_argument("--adopt-only", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    items = load_scripts(ROOT / args.scripts_dir)
    if not items:
        sys.exit(f"No usable scripts in {args.scripts_dir}")
    state = load_state()
    adopted = adopt_existing(items, state)
    if adopted:
        log(f"adopted {adopted} already-rendered videos")

    only = [s for s in args.only.split(",") if s]
    since = look_mtime()
    if args.restyle:  # finished videos rendered before the latest look change
        pending = [it for it in items
                   if state.get(it["slug"], {}).get("status") == "done" and stale_look(state[it["slug"]], since)
                   and plates_ready(it) and (not only or any(it["slug"].startswith(o) for o in only))]
    else:
        pending = [it for it in items
                   if state.get(it["slug"], {}).get("status") != "done"
                   and (args.retry_failed or state.get(it["slug"], {}).get("status") != "failed")
                   and (not only or any(it["slug"].startswith(o) for o in only))]
    if args.limit:
        pending = pending[:args.limit]
    log(f"{len(items)} scripts | {sum(1 for i in items if state.get(i['slug'], {}).get('status') == 'done')} done | "
        f"{len(pending)} to {'restyle' if args.restyle else 'make'}")
    if args.adopt_only or args.dry_run or not pending:
        for it in pending:
            log(f"  would make: {it['slug']} ({'plates ready' if plates_ready(it) else 'needs Colab plates'})")
        write_summary(items, state)
        return 0

    if not args.skip_validate:
        v = subprocess.run([sys.executable, str(ROOT / "scripts" / "flow" / "validate_scripts.py"), args.scripts_dir,
                            "--only", ",".join(it["slug"] for it in pending)], cwd=ROOT, capture_output=True, text=True)
        print(v.stdout, end="")
        if v.returncode != 0:
            sys.exit("Script validation failed (fix the scripts above, or pass --skip-validate).")
    preflight(args.no_colab or args.restyle, args.voice)
    acquire_lock()
    atexit.register(release_lock)
    atexit.register(stop_sessions)
    signal.signal(signal.SIGINT, _on_signal)
    signal.signal(signal.SIGTERM, _on_signal)
    LOG_DIR.mkdir(parents=True, exist_ok=True)

    q: "queue.Queue" = queue.Queue()
    results: dict = {}
    threading.Thread(target=producer, args=(pending, args.batch_videos, args.colab_retries, q, args.no_colab or args.restyle),
                     daemon=True).start()
    workers = [threading.Thread(target=worker, args=(q, state, args.voice, args.segment_sec, args.restyle, results), daemon=True)
               for _ in range(max(1, args.workers))]
    for w in workers:
        w.start()
    for w in workers:
        w.join()

    summary = write_summary(items, state)
    done = sum(1 for it in items if state.get(it["slug"], {}).get("status") == "done")
    subprocess.run([str(ROOT / "scripts" / "link-videos.sh")], capture_output=True)  # refresh output/videos/
    log(f"finished: {done}/{len(items)} done. Summary: {summary}")
    log(f"Colab sessions left running: {len(_active_sessions)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
