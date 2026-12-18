#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as planner from './topic-planner.mjs';
import {
  ROOT,
  RUNS_ROOT,
  atomicWriteJson,
  findBin,
  jaccard,
  loadPriorSpecs,
  readJsonSafe,
  resolveRunDir,
  runBin,
  scanBanned,
  sha12File,
  specParts,
  tokenize,
} from './lib/common.mjs';

const { selectTopic } = planner;
// Optional: planner may export recordUsage(topicObj, extra) which appends atomically.
const recordUsage = typeof planner.recordUsage === 'function' ? planner.recordUsage : null;

const SIGNOFF_PATH = path.join(ROOT, 'data', 'scripts-bank', 'script-audit-signoff.json');
const USED_TOPICS_PATH = path.join(ROOT, 'data', 'used-topics.json');
const CHILD_TIMEOUT_MS = 10 * 60 * 1000;
const RENDER_TIMEOUT_MS = 15 * 60 * 1000;
const PROBE_TIMEOUT_MS = 2 * 60 * 1000;
const AUDIO_MUX_TOLERANCE_SEC = 1.5;
const LOUDNESS_LUFS_RANGE = [-23, -12];
const NARRATION_JACCARD_MAX = 0.5;
const PRIOR_SPEC_LIMIT = 20;

function parseArgs(argv) {
  const args = { auto: false, pillar: null, topic: null, voice: null, outDir: null, fromBank: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--auto') args.auto = true;
    else if (argv[i] === '--from-bank') args.fromBank = true;
    else if (argv[i] === '--pillar' && argv[i + 1]) args.pillar = argv[++i];
    else if (argv[i] === '--topic' && argv[i + 1]) args.topic = argv[++i];
    else if (argv[i] === '--voice' && argv[i + 1]) args.voice = argv[++i].toUpperCase();
    else if (argv[i] === '--out-dir' && argv[i + 1]) args.outDir = argv[++i];
  }
  return args;
}

function slugify(str) {
  return (
    String(str || 'reel')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'reel'
  );
}

const normTopic = (s) => tokenize(s).join(' ');

function runChild(label, scriptArgs, timeoutMs = CHILD_TIMEOUT_MS) {
  console.log(`\n▶ ${label}`);
  const r = spawnSync(process.execPath, scriptArgs, { stdio: 'inherit', cwd: ROOT, timeout: timeoutMs });
  if (r.error) throw new Error(`${label} failed: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${label} exited with status ${r.status}`);
}

function runRender(args, timeoutMs) {
  console.log(`\n▶ remotion render`);
  const r = spawnSync('npx', args, { stdio: 'inherit', cwd: ROOT, timeout: timeoutMs });
  if (r.error) throw new Error(`remotion render failed: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`remotion render exited with status ${r.status}`);
}

function sh(bin, args, timeoutMs = PROBE_TIMEOUT_MS) {
  const r = runBin(bin, args, { timeout: timeoutMs });
  if (r.error) throw new Error(`${path.basename(bin)} failed: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${path.basename(bin)} exited ${r.status}: ${String(r.stderr).slice(-300)}`);
  return r;
}

/** Exact-token scoring. Digit tokens are mandatory (so "mulank 7" never matches a "mulank 1" script). */
export function pickBankScript(bank, topic) {
  const queryTokens = [...new Set(tokenize(topic))];
  if (queryTokens.length === 0) throw new Error(`Topic "${topic}" has no searchable tokens.`);
  const digitTokens = queryTokens.filter((t) => /\d/.test(t));
  const scored = [];
  for (const s of bank) {
    const set = new Set(tokenize(`${s.topic || ''} ${s.hook_0_3s || ''}`));
    if (digitTokens.some((t) => !set.has(t))) continue;
    let score = 0;
    for (const t of queryTokens) if (set.has(t)) score += /\d/.test(t) ? 3 : 1;
    if (score > 0) scored.push({ s, score });
  }
  if (scored.length === 0) throw new Error(`No unused bank script matches topic "${topic}".`);
  scored.sort((a, b) => b.score - a.score);
  const tied = scored.filter((x) => x.score === scored[0].score);
  if (tied.length > 1) {
    throw new Error(
      `Ambiguous bank match for "${topic}": ${tied.slice(0, 5).map((x) => x.s.id).join(', ')}. Use a more specific --topic.`
    );
  }
  return scored[0].s;
}

/** All prior run manifests under RUNS_ROOT, excluding the current run dir. */
function priorManifests(excludeDir) {
  if (!fs.existsSync(RUNS_ROOT)) return [];
  const out = [];
  for (const entry of fs.readdirSync(RUNS_ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(RUNS_ROOT, entry.name);
    if (path.resolve(dir) === path.resolve(excludeDir)) continue;
    const m = readJsonSafe(path.join(dir, 'manifest.json'));
    if (m) out.push({ dir: entry.name, m });
  }
  return out;
}

/** Records topic/sourceScriptId only after PASS. Uses planner.recordUsage when exported, else guarded RMW. */
function recordTopicUsage(selected, sourceScriptId, runId) {
  if (recordUsage) {
    recordUsage({ pillar: selected.pillar, topic: selected.topic }, { sourceScriptId, runId });
    return 'planner.recordUsage';
  }
  const raw = readJsonSafe(USED_TOPICS_PATH, {});
  const base = Array.isArray(raw) ? { used: raw } : raw && typeof raw === 'object' ? raw : {};
  const used = Array.isArray(base.used) ? [...base.used] : [];
  const history = Array.isArray(base.history) ? [...base.history] : [];
  if (sourceScriptId && !used.some((item) => (typeof item === 'string' ? item : item?.id) === sourceScriptId)) {
    used.push(sourceScriptId);
  }
  history.push({
    pillar: selected.pillar,
    topic: selected.topic,
    sourceScriptId,
    runId,
    selectedAt: selected.selectedAt,
    recordedAt: new Date().toISOString(),
  });
  atomicWriteJson(USED_TOPICS_PATH, { ...base, used, history: history.slice(-200) });
  return 'guarded-rmw';
}

async function main() {
  if (!fs.existsSync(SIGNOFF_PATH)) {
    console.error('❌ Blocked: data/scripts-bank/script-audit-signoff.json is required before rendering.');
    process.exit(1);
  }
  const signoff = JSON.parse(fs.readFileSync(SIGNOFF_PATH, 'utf8'));
  if (signoff?.overallVerdict !== 'PASS') {
    console.error('❌ Blocked: script-audit-signoff.json overallVerdict is not PASS.');
    process.exit(1);
  }

  const FFMPEG = findBin('ffmpeg');
  const FFPROBE = findBin('ffprobe');
  const args = parseArgs(process.argv.slice(2));
  const selected = selectTopic({ auto: args.auto, pillar: args.pillar, topic: args.topic, record: false });

  // Unique, isolated run dir. Refuse to reuse a non-empty dir.
  const runId = `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 6)}`;
  const requestedDir = args.outDir || process.env.RUN_DIR || null;
  const targetDir = requestedDir
    ? path.resolve(ROOT, String(requestedDir))
    : path.join(RUNS_ROOT, `${runId}-${slugify(selected.pillar)}-${slugify(selected.topic)}`);
  if (fs.existsSync(targetDir) && fs.readdirSync(targetDir).length > 0) {
    throw new Error(`Run directory ${targetDir} exists and is not empty. Pick a new --out-dir.`);
  }
  const runDir = resolveRunDir({ 'out-dir': targetDir });
  const publicDir = path.join(runDir, 'public');
  const outMp4 = path.join(runDir, 'reel.mp4');
  const pillarArgs = ['--pillar', selected.pillar, '--out-dir', runDir];
  console.log(`\n🎯 Selected Topic: [${selected.pillar}] ${selected.topic}`);
  console.log(`📁 Run Directory: ${runDir}`);

  // Remotion cache is per-run; shared remotion/public is never touched.
  fs.rmSync(path.join(ROOT, '.remotion'), { recursive: true, force: true });

  // ---- Spec ----------------------------------------------------------------
  let sourceScriptId = null;
  let bankEntry = null;
  const specPath = path.join(runDir, 'spec.json');
  if (args.fromBank) {
    const bank = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'scripts-bank', `${selected.pillar}.json`), 'utf8'));
    const usedRaw = readJsonSafe(USED_TOPICS_PATH, {});
    const usedArr = Array.isArray(usedRaw) ? usedRaw : Array.isArray(usedRaw?.used) ? usedRaw.used : [];
    const usedIds = new Set(usedArr.map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean));
    for (const { m } of priorManifests(runDir)) if (m.sourceScriptId) usedIds.add(m.sourceScriptId);
    const unusedBank = bank.filter((s) => !usedIds.has(s.id));
    if (unusedBank.length === 0) throw new Error(`No unused scripts remaining in bank for ${selected.pillar}.`);
    bankEntry = pickBankScript(unusedBank, selected.topic);
    sourceScriptId = bankEntry.id || null;
    atomicWriteJson(specPath, { ...bankEntry, totalDurationSec: 30 });
    console.log(`📚 Loaded bank script: ${bankEntry.id} (${bankEntry.topic})`);
  } else {
    runChild('generate-spec', ['scripts/generate-spec.mjs', '--topic', selected.topic, ...pillarArgs]);
  }
  if (!fs.existsSync(specPath)) throw new Error(`Spec missing at ${specPath}`);
  // Children read reel-spec.json; keep it byte-identical to the canonical spec.json.
  fs.copyFileSync(specPath, path.join(runDir, 'reel-spec.json'));
  const specHash = sha12File(specPath);
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));

  runChild('generate-vector-prompts', ['scripts/generate-vector-prompts.mjs', ...pillarArgs]);
  runChild('generate-social', ['scripts/generate-social.mjs', ...pillarArgs]);
  runChild('generate-voice', [
    'scripts/generate-voice.mjs',
    ...pillarArgs,
    ...(args.voice ? ['--voice', args.voice] : []),
  ]);

  // ---- Audio + props ------------------------------------------------------
  const voicePath = path.join(runDir, 'voiceover.wav');
  if (!fs.existsSync(voicePath)) throw new Error(`voiceover.wav missing in ${runDir}`);
  fs.mkdirSync(publicDir, { recursive: true });
  for (const file of ['voiceover.wav', 'ambient.wav', 'pop.wav']) {
    const src = path.join(runDir, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(publicDir, file));
  }
  const timestamps = readJsonSafe(path.join(runDir, 'timestamps.json'));
  if (!timestamps) throw new Error(`timestamps.json missing or unreadable in ${runDir}`);
  const propsPath = path.join(runDir, 'render-props.json');
  atomicWriteJson(propsPath, { runId, spec, timestamps });

  // ---- Pre-render duplicate gate (hard fail before render) ----------------
  const audioHash = sha12File(voicePath);
  const dupBefore = priorManifests(runDir).find(
    ({ m }) => (specHash && m.specHash === specHash) || (audioHash && m.audioHash === audioHash)
  );
  if (dupBefore) {
    throw new Error(`Duplicate specHash/audioHash detected (matches ${dupBefore.dir}). Aborting before render.`);
  }

  // ---- Render --------------------------------------------------------------
  fs.rmSync(path.join(ROOT, '.remotion'), { recursive: true, force: true });
  runRender(
    [
      'remotion', 'render', 'remotion/src/index.ts', 'ReelComposition', outMp4,
      `--public-dir=${publicDir}`, `--props=${propsPath}`,
      '--bundle-cache=false', '--overwrite', '--concurrency=2',
    ],
    RENDER_TIMEOUT_MS
  );

  // ---- Review artifacts (warn, do not silently swallow) -------------------
  const warnings = [];
  const reviewDir = path.join(runDir, 'review');
  fs.mkdirSync(reviewDir, { recursive: true });
  const contactSheet = path.join(reviewDir, 'contact-sheet.jpg');
  const cover = path.join(runDir, 'cover.jpg');
  for (const [label, argv, out] of [
    ['contact-sheet', ['-y', '-i', outMp4, '-vf', 'fps=1,scale=360:-1,tile=6x6', '-frames:v', '1', contactSheet], contactSheet],
    ['cover', ['-y', '-ss', '1', '-i', outMp4, '-frames:v', '1', cover], cover],
  ]) {
    try {
      sh(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...argv]);
    } catch (err) {
      const msg = `${label} generation failed: ${err.message}`;
      console.warn(`⚠ ${msg}`);
      warnings.push(msg);
      if (fs.existsSync(out)) fs.rmSync(out, { force: true });
    }
  }

  // ---- Manifest ------------------------------------------------------------
  const manifest = {
    runId,
    pillar: selected.pillar,
    topic: spec.topic || selected.topic,
    voiceId: args.voice || 'HN',
    voiceProfileId: timestamps.voiceProfileId ?? null,
    sourceScriptId,
    specHash,
    audioHash,
    durationSec: timestamps.durationSec,
    createdAt: new Date().toISOString(),
  };
  atomicWriteJson(path.join(runDir, 'manifest.json'), manifest);

  // ---- Measured self-evaluation -------------------------------------------
  const checks = {};
  const measured = {};
  let mp4Info = null;
  try {
    mp4Info = JSON.parse(sh(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', outMp4]).stdout);
  } catch (err) {
    warnings.push(`ffprobe mp4 failed: ${err.message}`);
  }
  const vStream = mp4Info?.streams?.find((s) => s.codec_type === 'video');
  const aStreams = mp4Info?.streams?.filter((s) => s.codec_type === 'audio') ?? [];
  const mp4Dur = Number(mp4Info?.format?.duration);
  measured.width = vStream?.width ?? null;
  measured.height = vStream?.height ?? null;
  measured.avgFrameRate = vStream?.avg_frame_rate ?? null;
  measured.audioStreams = aStreams.length;
  measured.mp4DurationSec = Number.isFinite(mp4Dur) ? mp4Dur : null;
  checks.mp4Ok = Boolean(mp4Info) && fs.statSync(outMp4).size > 100_000 && Number.isFinite(mp4Dur);
  checks.videoDimsOk = measured.width === 1080 && measured.height === 1920;
  checks.fpsOk = measured.avgFrameRate === '30/1';
  checks.singleAudioOk = aStreams.length === 1;

  const audioProbe = JSON.parse(sh(FFPROBE, ['-v', 'error', '-show_format', '-of', 'json', voicePath]).stdout);
  const audioDur = Number(audioProbe?.format?.duration);
  measured.audioDurationSec = audioDur;
  checks.durationSyncOk = checks.mp4Ok && Math.abs(mp4Dur - audioDur) <= AUDIO_MUX_TOLERANCE_SEC;

  try {
    const r = sh(FFMPEG, ['-hide_banner', '-nostats', '-i', outMp4, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
    const block = r.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/);
    const lufs = block ? Number(JSON.parse(block[0]).input_i) : NaN;
    measured.loudnessLufs = Number.isFinite(lufs) ? lufs : null;
    checks.loudnessOk = Number.isFinite(lufs) && lufs >= LOUDNESS_LUFS_RANGE[0] && lufs <= LOUDNESS_LUFS_RANGE[1];
  } catch (err) {
    warnings.push(`loudness measurement failed: ${err.message}`);
    checks.loudnessOk = false;
  }

  try {
    const r = sh(FFMPEG, ['-hide_banner', '-nostats', '-i', outMp4, '-af', 'silencedetect=noise=-50dB:d=2', '-f', 'null', '-']);
    const longSilences = [...r.stderr.matchAll(/silence_duration: ([\d.]+)/g)].map((m) => Number(m[1])).filter((d) => d > 2);
    measured.silenceSegmentsOver2s = longSilences.length;
    checks.noSilenceOk = longSilences.length === 0;
  } catch (err) {
    warnings.push(`silencedetect failed: ${err.message}`);
    checks.noSilenceOk = false;
  }

  const frameHashes = [];
  if (checks.mp4Ok) {
    const sampleTimes = [0.5, mp4Dur / 2, Math.max(mp4Dur - 1, 1)];
    sampleTimes.forEach((t, i) => {
      const framePath = path.join(reviewDir, `probe-frame-${i}.png`);
      try {
        sh(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(t), '-i', outMp4, '-frames:v', '1', framePath]);
        frameHashes.push(sha12File(framePath));
      } catch (err) {
        warnings.push(`frame sample ${i} failed: ${err.message}`);
      } finally {
        fs.rmSync(framePath, { force: true });
      }
    });
  }
  measured.distinctFrameHashes = new Set(frameHashes.filter(Boolean)).size;
  checks.frameMotionOk = measured.distinctFrameHashes >= 2;

  const wavSize = fs.statSync(voicePath).size;
  checks.wavOk = wavSize > 1000;
  checks.durOk = timestamps.durationSec >= 15 && timestamps.durationSec <= 45;

  const socialText = fs.existsSync(path.join(runDir, 'social-publish.txt'))
    ? fs.readFileSync(path.join(runDir, 'social-publish.txt'), 'utf8')
    : '';
  const vectorText = fs.existsSync(path.join(runDir, 'vector-prompts.md'))
    ? fs.readFileSync(path.join(runDir, 'vector-prompts.md'), 'utf8')
    : '';
  const bannedHits = scanBanned(
    { spec: JSON.stringify(spec), 'social-publish.txt': socialText, 'vector-prompts.md': vectorText },
    spec.topic || selected.topic
  );
  measured.bannedHits = bannedHits.length;
  checks.noBanned = bannedHits.length === 0;

  const priors = priorManifests(runDir);
  checks.isUnique = !priors.some(
    ({ m }) => (specHash && m.specHash === specHash) || (audioHash && m.audioHash === audioHash)
  );

  const priorSpecs = loadPriorSpecs(PRIOR_SPEC_LIMIT, runDir);
  const curNarration = specParts(spec).narration;
  const maxSim = priorSpecs.reduce((mx, p) => Math.max(mx, jaccard(curNarration, p.narration)), 0);
  measured.maxNarrationJaccard = Number(maxSim.toFixed(3));
  checks.jaccardOk = maxSim < NARRATION_JACCARD_MAX;

  checks.captionIntegrityOk =
    fs.existsSync(cover) &&
    fs.existsSync(contactSheet) &&
    (spec.beats || []).every((b) =>
      (b.captions || []).every((c) => (c.highlightWords || []).every((w) => (c.text || '').includes(w)))
    );
  const specStr = JSON.stringify(spec);
  checks.scriptOriginalityOk =
    !/\(\d{3}\)/.test(specStr) &&
    !specStr.includes('क्या आप भी अंदर से थक चुके हैं?') &&
    !specStr.includes('अक्सर चुपचाप मन पर बोझ बढ़ा देता है');

  const topicSyncOk = bankEntry
    ? sourceScriptId === spec.id && spec.topic === bankEntry.topic
    : normTopic(spec.topic) === normTopic(selected.topic);
  checks.slugSyncOk = spec.pillar === selected.pillar && topicSyncOk;

  const verdict = Object.values(checks).every(Boolean) ? 'PASS' : 'NEEDS_FIX';

  let usageRecordedVia = null;
  if (verdict === 'PASS') usageRecordedVia = recordTopicUsage(selected, sourceScriptId, runId);

  const selfEval = {
    verdict,
    runId,
    pillar: selected.pillar,
    topic: selected.topic,
    sourceScriptId,
    usageRecordedVia,
    checks,
    measured,
    warnings,
    durationSec: timestamps.durationSec,
    resolution: '1080x1920',
    fps: 30,
    thresholds: { audioMuxToleranceSec: AUDIO_MUX_TOLERANCE_SEC, loudnessLufs: LOUDNESS_LUFS_RANGE, narrationJaccardMax: NARRATION_JACCARD_MAX },
  };
  atomicWriteJson(path.join(runDir, 'self-evaluation.json'), selfEval);
  const rows = Object.entries(checks).map(([k, v]) => `- **${k}:** ${v}`).join('\n');
  fs.writeFileSync(
    path.join(runDir, 'self-evaluation.md'),
    `# Self-Evaluation (${verdict})\n\n- **Run ID:** ${runId}\n- **Pillar / Topic:** ${selected.pillar} / ${selected.topic}\n- **Duration:** ${timestamps.durationSec}s\n\n## Checks\n${rows}\n`
  );

  if (verdict !== 'PASS') {
    console.error(`\n❌ NEEDS_FIX. See ${path.join(runDir, 'self-evaluation.json')}`);
    process.exit(2);
  }
  console.log(`\n✅ Done! Saved all artifacts + self-evaluation (PASS) to ${runDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
