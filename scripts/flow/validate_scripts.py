#!/usr/bin/env python3
"""Validate hand-written flow scripts before any Colab or render time is spent.

Usage: validate_scripts.py <scripts-dir> [--only slug1,slug2]
Exit 1 on any ERROR; WARN lines are advisory. Rules mirror data/flow-scripts/AUTHORING.md.
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BEAT_TYPES = ["hook", "story", "examples", "cta"]
PILLARS = {"reiki", "counselling"}
CTA_MUST = ["shiviehealing.com", "+91 96345 12156", "Tele-MANAS 14416", "डॉ. शिवी गुप्ता"]
CTA_LEAD = {"reiki": "रेकी", "counselling": "काउंसलिंग"}
# Outcome / medical claims that must never appear (Reiki and counselling are support, not treatment).
CLAIMS = ["ठीक हो जाएगा", "ठीक हो जाएँगे", "गारंटी", "100%", "पक्का असर", "बीमारी दूर", "रोग दूर", "इलाज करता", "इलाज करती",
          "दवा छोड़", "cure", "guarantee", "डिप्रेशन खत्म", "चमत्कार"]
OLD_CONTACT = ["98378", "91692", "drshiviegupta"]
GENDERED = re.compile(r"(?:थक|घबरा|परेशान|अकेले?|खोए|डरे)\s*(?:गए|गई|गयी)\s*हैं")
RAW_MIN, RAW_MAX = 260, 345  # ~24-28s at Hindi Companion speed 0.88 (about 11.6 raw chars/s)
HOOK_MAX_CHARS = 75


def check(path: Path) -> tuple[list[str], list[str], dict]:
    errs: list[str] = []
    warns: list[str] = []
    try:
        d = json.loads(path.read_text(encoding="utf-8"))
    except ValueError as exc:
        return [f"invalid JSON: {exc}"], [], {}

    pillar = d.get("pillar")
    if pillar not in PILLARS:
        errs.append(f"pillar must be one of {sorted(PILLARS)}")
    for k in ("topic", "topPill", "bottomPill"):
        if not str(d.get(k, "")).strip():
            errs.append(f"missing {k}")
    for k in ("topPill", "bottomPill"):
        if len(str(d.get(k, ""))) > 26:
            warns.append(f"{k} is long ({len(d[k])} chars): pills are small")
    sp = d.get("scenePrompts") or []
    if len(sp) != 5:
        errs.append(f"scenePrompts must have 5 entries (has {len(sp)})")
    for i, p in enumerate(sp):
        if len(str(p)) < 40:
            errs.append(f"scenePrompts[{i}] is too short to steer SDXL")
        if re.search(r"\b(text|logo|watermark|caption|words)\b", str(p), re.I):
            warns.append(f"scenePrompts[{i}] mentions text/logo: SDXL will draw garbled letters")

    beats = d.get("beats") or []
    if [b.get("type") for b in beats] != BEAT_TYPES:
        errs.append(f"beats must be exactly {BEAT_TYPES} in order")
        return errs, warns, d
    narr = [str(b.get("narration", "")).strip() for b in beats]
    raw = sum(len(n) for n in narr)
    if not RAW_MIN <= raw <= RAW_MAX:
        errs.append(f"narration is {raw} chars; target {RAW_MIN}-{RAW_MAX} for a 24-28s reel")

    hook = narr[0]
    if len(hook) > HOOK_MAX_CHARS:
        errs.append(f"hook is {len(hook)} chars (max {HOOK_MAX_CHARS}): it must land in the first 3 seconds")
    if not re.search(r"[?]|क्या|क्यों|कैसे|कब|कौन|कितना|!", hook):
        warns.append("hook is not a question or tension line (use a relatable question or a surprising contrast)")
    if re.search(r"^(नमस्ते|आज हम|दोस्तों|हेलो)", hook):
        errs.append("hook opens with a greeting/filler; open on the tension")

    cta = narr[3]
    for must in CTA_MUST:
        if must not in cta:
            errs.append(f"CTA missing '{must}'")
    lead = cta.split("डॉ.")[0]
    if pillar in CTA_LEAD and CTA_LEAD[pillar] not in lead:
        warns.append(f"CTA lead does not mention '{CTA_LEAD[pillar]}' ({pillar}); fine for a deliberate variant")

    text = " ".join(narr)
    for c in CLAIMS:
        if c.lower() in text.lower():
            errs.append(f"claim/guarantee wording: '{c}'")
    for c in OLD_CONTACT:
        if c in text or c in json.dumps(d, ensure_ascii=False):
            errs.append(f"old contact detail '{c}'")
    if GENDERED.search(text):
        warns.append("gendered plural verb form addressed to viewer (use a neutral phrasing)")
    if pillar == "reiki":
        framed = any(k in narr[2] + narr[3] for k in ("इलाज नहीं", "इलाज के लिए नहीं", "विकल्प नहीं", "सेल्फ़-केयर", "अभ्यास"))
        if not framed:
            errs.append("reiki script must frame Reiki as relaxation/practice, not treatment (e.g. 'इलाज नहीं')")
        if "रेकी" in hook and re.search(r"इलाज|ठीक", hook):
            errs.append("reiki hook implies treatment")

    for i, b in enumerate(beats):
        caps = b.get("captions") or []
        if not caps:
            warns.append(f"beat {i + 1} has no captions[] highlight hint")
        for c in caps:
            for hw in c.get("highlightWords", []):
                if hw not in narr[i] and hw not in c.get("text", ""):
                    warns.append(f"highlight '{hw}' not found in beat {i + 1}")
    return errs, warns, d


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    folder = ROOT / sys.argv[1]
    only: set[str] = set()
    if "--only" in sys.argv:
        only = {s for s in sys.argv[sys.argv.index("--only") + 1].split(",") if s}
    files = [p for p in sorted(folder.glob("*.json")) if not only or p.stem in only]
    hooks: Counter = Counter()
    bad = 0
    for p in files:
        errs, warns, d = check(p)
        if d.get("beats"):
            hooks[str(d["beats"][0].get("narration", "")).split()[:1][0] if d["beats"][0].get("narration") else ""] += 1
        for e in errs:
            print(f"ERROR {p.name}: {e}")
        for w in warns:
            print(f"warn  {p.name}: {w}")
        bad += bool(errs)
    top, n = (hooks.most_common(1) or [("", 0)])[0]
    if len(files) >= 6 and n / len(files) > 0.35:
        print(f"warn  batch: {n}/{len(files)} hooks open with '{top}'. Vary the opening pattern (see AUTHORING.md)")
    print(f"validated {len(files)} scripts: {bad} with errors")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
