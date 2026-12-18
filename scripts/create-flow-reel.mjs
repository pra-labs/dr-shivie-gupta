#!/usr/bin/env node
// Flow reel: narration-driven vertical reel with one still plate per ~4.5s scene,
// phrase captions, and a closing end card. Renders the Remotion composition `FlowReel`.
//
// Usage:
//   node scripts/create-flow-reel.mjs --pillar <p> --topic "<t>" --voice HC
//       [--plates-dir <dir with plate-*.png>] [--no-colab] [--segment-sec 4.5]
//   node scripts/create-flow-reel.mjs --from-run <dir> [--plates-dir <dir>] [--no-colab]   (resume)
//   node scripts/create-flow-reel.mjs --from-run <dir> --dry-run                           (timeline only)
//
// Exit codes: 0 PASS, 1 error, 2 NEEDS_FIX, 3 plates missing (Colab step needed; nothing rendered).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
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
  sha12,
  sha12File,
  specParts,
  tokenize,
} from './lib/common.mjs';

const { selectTopic } = planner;
const recordUsage = typeof planner.recordUsage === 'function' ? planner.recordUsage : null;

const SIGNOFF_PATH = path.join(ROOT, 'data', 'scripts-bank', 'script-audit-signoff.json');
const CHILD_TIMEOUT_MS = 10 * 60 * 1000;
const PLATE_TIMEOUT_MS = 30 * 60 * 1000;
const RENDER_TIMEOUT_MS = 15 * 60 * 1000;
const PROBE_TIMEOUT_MS = 2 * 60 * 1000;
const AUDIO_MUX_TOLERANCE_SEC = 1.5;
const LOUDNESS_LUFS_RANGE = [-23, -12];
const NARRATION_JACCARD_MAX = 0.5;
const PRIOR_SPEC_LIMIT = 20;
const SEG_SEC_DEFAULT = 4.5;
const CARD_BEFORE_END_MIN = 8; // card starts no earlier than dur - 8 (about when the website is spoken)
const CARD_BEFORE_END_MAX = 3.5; // and no later than dur - 3.5
const CAPTION_GAP_MAX = 0.25;
const CAPTION_COVER_MIN = 0.9;
const PLATE_MIN_DISTINCT = 3;
const DRY_RUN_DIR =
  process.env.FLOW_DRY_RUN_DIR || '/private/tmp/claude-502/s/725913626407/scratchpad/flowdry';

const END_CARD = {
  name: 'Dr. Shivie Gupta • डॉ. शिवी गुप्ता',
  tagline: 'Confidential voice-only counselling',
  services: 'Individual • Couple • Family • Reiki on request',
  website: 'shiviehealing.com',
  phone: '+91 96345 12156',
  email: 'contact@shiviehealing.com',
  tele: 'Non-emergency • Tele-MANAS: 14416',
};

// Words that start a new phrase chunk (break before them).
const BREAK_BEFORE = new Set(['और', 'या', 'लेकिन', 'तो', 'कि', 'जो', 'क्योंकि', 'अगर', 'जब', 'फिर', 'इसलिए']);
// Contact text is shown by the end card, so it is stripped from captions there.
const CONTACT_RE = /@|\.com|\.in\b|\+|\d|[०-९]|14416|tele|manas|shivie|shiviehealing|drshivie|टेली/i;

// Postpositions stay glued to the word before them: a caption never starts with one.
const POSTPOSITIONS = new Set(['को', 'से', 'में', 'पर', 'का', 'की', 'के', 'ने', 'तक', 'भी', 'ही']);

const pad2 = (n) => String(n).padStart(2, '0');
const round3 = (n) => Math.round(n * 1000) / 1000;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

function usage() {
  return [
    'Usage:',
    '  node scripts/create-flow-reel.mjs --pillar <p> --topic "<t>" --voice HC [--plates-dir <dir>] [--no-colab] [--segment-sec 4.5]',
    '  node scripts/create-flow-reel.mjs --from-run <dir> [--plates-dir <dir>] [--no-colab]',
    '  node scripts/create-flow-reel.mjs --pillar <p> --topic "<t>" --spec-file <spec.json> [--plates-dir <dir>]   (hand-written script, no LLM)',
    '  node scripts/create-flow-reel.mjs --from-run <dir> --dry-run',
    '',
    'Flags: --out-dir <dir> (new run dir for a fresh run), --help',
  ].join('\n');
}

function parseArgs(argv) {
  const args = {
    pillar: null, topic: null, voice: null, platesDir: null, noColab: false,
    segSec: SEG_SEC_DEFAULT, fromRun: null, rerender: false, dryRun: false, outDir: null, specFile: null, help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} requires a value`);
      return v;
    };
    switch (a) {
      case '--help':
      case '-h': args.help = true; break;
      case '--dry-run': args.dryRun = true; break;
      case '--no-colab': args.noColab = true; break;
      case '--rerender': args.rerender = true; break; // re-render a script that already has a run (ignores its own earlier runs in the similarity/duplicate gates)
      case '--pillar': args.pillar = value().toLowerCase(); break;
      case '--topic': args.topic = value(); break;
      case '--voice': args.voice = value().toUpperCase(); break;
      case '--plates-dir': args.platesDir = value(); break;
      case '--segment-sec': args.segSec = Number(value()); break;
      case '--from-run': args.fromRun = value(); break;
      case '--spec-file': args.specFile = value(); break;
      case '--out-dir': args.outDir = value(); break;
      default: throw new Error(`Unknown argument: ${a}\n${usage()}`);
    }
  }
  if (!(args.segSec >= 2 && args.segSec <= 15)) throw new Error('--segment-sec must be between 2 and 15');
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

function runChild(label, scriptArgs, timeoutMs = CHILD_TIMEOUT_MS) {
  console.log(`\n▶ ${label}`);
  const r = spawnSync(process.execPath, scriptArgs, { stdio: 'inherit', cwd: ROOT, timeout: timeoutMs });
  if (r.error) throw new Error(`${label} failed: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${label} exited with status ${r.status}`);
}

function runRender(args, timeoutMs) {
  console.log('\n▶ remotion render FlowReel');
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

function listPlateFiles(dir) {
  if (!dir || !fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^plate-\d+\.png$/i.test(f))
    .sort()
    .map((f) => path.join(dir, f))
    .filter((f) => fs.statSync(f).size > 0);
}

/** Splits word tokens into phrase chunks of 2-5 words, breaking at punctuation or before conjunctions. */
export function chunkWords(texts) {
  const chunks = [];
  let cur = [];
  for (let ti = 0; ti < texts.length; ti++) {
    const t = texts[ti];
    const bare = t.replace(/[।?!,.'"“”‘’]/g, '');
    if (cur.length >= 2 && BREAK_BEFORE.has(bare)) {
      chunks.push(cur);
      cur = [];
    }
    cur.push(t);
    const punct = /[।?!,.:;]$/.test(t);
    // A chunk may run to 6 words when the next word closes the clause, so a lone tail word never starts a caption.
    const nextBare = ti + 1 < texts.length ? texts[ti + 1].replace(/[।?!,.:;'"“”‘’]/g, '') : '';
    const nextCloses = ti + 1 < texts.length && (/[।?!,.:;]$/.test(texts[ti + 1]) || POSTPOSITIONS.has(nextBare));
    if ((cur.length >= 5 && !(cur.length === 5 && nextCloses)) || (punct && cur.length >= 2)) {
      chunks.push(cur);
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur);
  // Avoid a dangling one-word caption when it fits in the previous chunk.
  if (chunks.length > 1 && chunks.at(-1).length === 1) {
    if (chunks.at(-2).length < 5) {
      const last = chunks.pop();
      chunks.at(-1).push(...last);
    } else {
      chunks.at(-1).unshift(chunks.at(-2).pop()); // 5+1 becomes 4+2
    }
  }
  return chunks.map((c) => c.join(' '));
}

/**
 * Builds the flow timeline from the spec beats and the audio duration.
 * Time is distributed by expanded-TTS character weight (same weighting as generate-voice buildTimestamps).
 */
export function buildTimeline(spec, durationSec, segSec, prepareTtsText) {
  const beats = Array.isArray(spec.beats) ? spec.beats : [];
  const words = [];
  let lastBeat = -1;
  beats.forEach((b, bi) => {
    const parts = String(b.narration || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return;
    lastBeat = bi;
    parts.forEach((text, j) => {
      words.push({
        text,
        beat: bi,
        sentEnd: j === parts.length - 1 || /[।?!.]$/.test(text),
        weight: Math.max(1, prepareTtsText(text).length),
      });
    });
  });
  if (words.length < 5) throw new Error('Too few narration words in spec.beats[].narration');

  let cum = 0;
  for (const w of words) {
    w.startW = cum;
    cum += w.weight;
    w.endW = cum;
  }
  const totalW = cum;
  const dur = Number(durationSec);
  if (!(dur >= 10)) throw new Error(`Audio duration ${dur}s is too short for a flow reel`);

  const N = Math.max(5, Math.round(dur / segSec));
  const finalBeatStart = (words.find((w) => w.beat === lastBeat).startW * dur) / totalW;
  const endStart = round3(clamp(finalBeatStart, dur - CARD_BEFORE_END_MIN, dur - CARD_BEFORE_END_MAX));

  // Narration before the card is split into N-1 contiguous groups; the card owns the rest.
  const Wc = (endStart * totalW) / dur;
  const cutRaw = words.findIndex((w) => w.startW >= Wc);
  const cut = cutRaw === -1 ? words.length : cutRaw;
  if (cut < N - 1) throw new Error(`Only ${cut} narration words before the end card; need at least ${N - 1}`);

  const quota = Wc / (N - 1);
  const starts = [0];
  for (let k = 1; k < N - 1; k++) {
    const prev = starts[starts.length - 1];
    const target = k * quota;
    let best = prev + 1;
    let bestCost = Infinity;
    for (let c = prev + 1; c <= cut - (N - 1 - k); c++) {
      // Scene cuts land on sentence ends (a mid-sentence cut pays 4 segment quotas), so a plate never changes mid-thought.
      const cost = Math.abs(words[c - 1].endW - target) + (words[c - 1].sentEnd ? 0 : 4 * quota);
      if (cost < bestCost) {
        bestCost = cost;
        best = c;
      }
    }
    starts.push(best);
  }
  const groupEnds = [...starts.slice(1), cut];
  const tb = [0, ...starts.slice(1).map((s) => (words[s].startW * dur) / totalW), endStart];

  const contactFree = (w) => !CONTACT_RE.test(w.text);
  const segs = [];
  for (let i = 0; i < N - 1; i++) {
    segs.push({
      index: i,
      startSec: round3(tb[i]),
      endSec: round3(tb[i + 1]),
      words: words.slice(starts[i], groupEnds[i]),
      card: false,
    });
  }
  segs.push({
    index: N - 1,
    startSec: endStart,
    endSec: round3(dur),
    words: words.slice(cut).filter(contactFree),
    card: true,
  });

  const highlights = beats.flatMap((b) => (b.captions || []).flatMap((c) => c.highlightWords || []));
  // Captions are chunked per sentence over the whole narration (never per scene), so a scene cut can not
  // leave an orphan fragment like "हैं? जब बातें...". Contact text is dropped (the end card carries it).
  // The CTA beat is never captioned: the end card carries it, so no half-sentence fragment appears before the card.
  const capWords = words.filter((w) => w.beat !== lastBeat && contactFree(w));
  const sentences = [];
  let curSentence = [];
  for (const w of capWords) {
    curSentence.push(w);
    if (w.sentEnd) {
      sentences.push(curSentence);
      curSentence = [];
    }
  }
  if (curSentence.length) sentences.push(curSentence);
  const rawCaps = [];
  for (const sent of sentences) {
    let at = 0;
    for (const text of chunkWords(sent.map((w) => w.text))) {
      const n = text.split(' ').length;
      rawCaps.push({ text, startSec: (sent[at].startW * dur) / totalW, spokenEnd: (sent[at + n - 1].endW * dur) / totalW });
      at += n;
    }
  }
  // Contiguous cues: each one runs until the next begins (no flicker gaps); the last ends when its words end.
  const captions = rawCaps.map((c, j) => {
    const cap = { text: c.text, startSec: round3(c.startSec), endSec: round3(j + 1 < rawCaps.length ? rawCaps[j + 1].startSec : c.spokenEnd) };
    const hl = highlights.find((h) => h && c.text.includes(h));
    if (hl) cap.highlight = [hl];
    return cap;
  });

  return {
    durationSec: round3(dur),
    ctaStartSec: round3(finalBeatStart),
    segCount: N,
    endStart,
    segments: segs.map((s) => ({
      index: s.index,
      startSec: s.startSec,
      endSec: s.endSec,
      card: s.card,
      text: s.words.map((w) => w.text).join(' '),
      plateFile: `plates/plate-${pad2(s.index)}.png`,
    })),
    captions,
    endCard: { startSec: endStart, ...END_CARD },
  };
}

export function timelineChecks(tl) {
  // Captions cover the narration before the CTA; the CTA itself is carried by the end card.
  const limit = Math.min(tl.ctaStartSec ?? tl.durationSec, tl.durationSec);
  const caps = tl.captions;
  const covered = caps.reduce((s, c) => s + Math.max(0, Math.min(c.endSec, limit) - Math.min(c.startSec, limit)), 0);
  let maxGap = Math.max(caps[0]?.startSec ?? limit, limit - (caps.at(-1)?.endSec ?? 0), 0);
  let overlap = false;
  for (let i = 1; i < caps.length; i++) {
    const gap = caps[i].startSec - caps[i - 1].endSec;
    if (gap > maxGap) maxGap = gap;
    if (gap < -0.001) overlap = true;
  }
  const cardStart = tl.endCard.startSec;
  return {
    coverage: covered / limit,
    maxGapSec: round3(maxGap),
    overlap,
    captionsCoverOk: covered / limit >= CAPTION_COVER_MIN,
    gapsOk: maxGap <= CAPTION_GAP_MAX && !overlap,
    cardWindowOk: cardStart >= tl.durationSec - CARD_BEFORE_END_MIN - 0.001 && cardStart <= tl.durationSec - CARD_BEFORE_END_MAX,
    cardCaptionsCleanOk: caps.every((c) => c.startSec < cardStart - 0.001 || !CONTACT_RE.test(c.text)),
  };
}

function printTimeline(tl, checks) {
  console.log(`segments: ${tl.segCount} | captions: ${tl.captions.length} | duration: ${tl.durationSec}s`);
  console.log(`caption coverage: ${(checks.coverage * 100).toFixed(1)}% | max gap: ${checks.maxGapSec}s | overlap: ${checks.overlap}`);
  console.log(`end card starts: ${tl.endCard.startSec}s`);
  console.log('\nFirst 5 captions:');
  for (const c of tl.captions.slice(0, 5)) console.log(`  ${c.startSec.toFixed(2)}-${c.endSec.toFixed(2)}  ${c.text}`);
  console.log('\nSegment table:');
  console.log('  idx  start   end     dur    words  plate');
  for (const s of tl.segments) {
    const words = s.text ? s.text.split(' ').length : 0;
    console.log(
      `  ${pad2(s.index)}   ${s.startSec.toFixed(2).padStart(6)}  ${s.endSec.toFixed(2).padStart(6)}  ${(s.endSec - s.startSec).toFixed(2).padStart(6)}  ${String(words).padStart(5)}  ${s.plateFile}${s.card ? ' (end card)' : ''}`
    );
  }
}

function buildProps({ runId, tl, hasAmbient, hasPop }) {
  return {
    runId,
    durationSec: tl.durationSec,
    audioFile: 'voiceover.wav',
    ...(hasAmbient ? { ambientFile: 'ambient.wav' } : {}),
    ...(hasPop ? { popFile: 'pop.wav' } : {}),
    segments: tl.segments.map((s) => ({ plateFile: s.plateFile, startSec: s.startSec, endSec: s.endSec })),
    captions: tl.captions,
    endCard: tl.endCard,
  };
}

function readRunInputs(runDir) {
  const specPath = fs.existsSync(path.join(runDir, 'reel-spec.json'))
    ? path.join(runDir, 'reel-spec.json')
    : path.join(runDir, 'spec.json');
  const spec = readJsonSafe(specPath);
  const timestamps = readJsonSafe(path.join(runDir, 'timestamps.json'));
  if (!spec) throw new Error(`spec.json missing or unreadable in ${runDir}`);
  if (!timestamps) throw new Error(`timestamps.json missing or unreadable in ${runDir}`);
  return { spec, timestamps };
}

async function runDry(args) {
  const runDir = path.resolve(ROOT, args.fromRun);
  const { spec, timestamps } = readRunInputs(runDir);
  const { prepareTtsText } = await import('./generate-voice.mjs');
  const tl = buildTimeline(spec, timestamps.durationSec, args.segSec, prepareTtsText);
  const checks = timelineChecks(tl);
  printTimeline(tl, checks);
  console.log(`\nchecks: coverage ${checks.captionsCoverOk ? 'ok' : 'FAIL'} | gaps ${checks.gapsOk ? 'ok' : 'FAIL'} | card window ${checks.cardWindowOk ? 'ok' : 'FAIL'} | card captions clean ${checks.cardCaptionsCleanOk ? 'ok' : 'FAIL'}`);
  fs.mkdirSync(DRY_RUN_DIR, { recursive: true });
  const propsPath = path.join(DRY_RUN_DIR, 'flow-props.json');
  atomicWriteJson(propsPath, buildProps({ runId: `dry-${path.basename(runDir)}`, tl, hasAmbient: true, hasPop: true }));
  console.log(`\nflow-props.json: ${propsPath}`);
  return checks;
}

function printNextSteps(runDir, count, reason) {
  console.error(`\n⚠ Plates not available (${reason}). Nothing was rendered.`);
  console.error('Next steps:');
  console.error(`  1. Prompts are in ${runDir} (plate-prompts.json). Run scripts/colab/gen_plates.py on a free Colab T4`);
  console.error(`     with that file. It must write ${count} files as ${path.join(runDir, 'plates')}/plate-NN.png (1080x1920).`);
  console.error(`     Download the folder into ${path.join(runDir, 'plates')}/ or pass it with --plates-dir.`);
  console.error(`  2. Resume: node scripts/create-flow-reel.mjs --from-run ${runDir} --plates-dir <dir>`);
}

async function obtainPlates({ args, runDir, tl, pillar, topic, spec }) {
  const targetDir = path.join(runDir, 'plates');
  if (args.platesDir) {
    const src = listPlateFiles(path.resolve(ROOT, args.platesDir));
    if (src.length === 0) throw new Error(`No plate-*.png files in ${args.platesDir}`);
    return { files: src, source: 'plates-dir' };
  }
  const existing = listPlateFiles(targetDir);
  if (existing.length >= tl.segCount) return { files: existing, source: 'existing' };

  const plates = await import('./flow/plates.mjs');
  const prompts = await plates.buildScenePrompts({
    topic: spec.topic || topic,
    pillar,
    segments: tl.segments.map((s) => ({ text: s.text })),
    count: tl.segCount,
  });
  fs.mkdirSync(runDir, { recursive: true });
  const seedBase = parseInt(sha12(Buffer.from(String(topic))), 16) % 100000;
  plates.writePlatePromptsFile(runDir, prompts, { seedBase });
  if (args.noColab) {
    printNextSteps(runDir, tl.segCount, '--no-colab');
    process.exit(3);
  }
  const res = await plates.generatePlatesColab(runDir, { timeoutMs: PLATE_TIMEOUT_MS });
  if (!res?.ok) {
    printNextSteps(runDir, tl.segCount, res?.reason || 'Colab generation failed');
    process.exit(3);
  }
  const made = listPlateFiles(targetDir);
  if (made.length === 0) {
    printNextSteps(runDir, tl.segCount, 'no plate files after Colab run');
    process.exit(3);
  }
  return { files: made, source: 'colab' };
}

async function runFull(args) {
  if (!args.fromRun && (!args.pillar || !args.topic)) throw new Error(`Pass --pillar and --topic.\n${usage()}`);
  if (!fs.existsSync(SIGNOFF_PATH)) throw new Error('Blocked: data/scripts-bank/script-audit-signoff.json is required before rendering.');
  const signoff = JSON.parse(fs.readFileSync(SIGNOFF_PATH, 'utf8'));
  if (signoff?.overallVerdict !== 'PASS') throw new Error('Blocked: script-audit-signoff.json overallVerdict is not PASS.');

  const FFMPEG = findBin('ffmpeg');
  const FFPROBE = findBin('ffprobe');

  let selected = null;
  let runDir;
  let runId;
  if (args.fromRun) {
    runDir = resolveRunDir({ 'out-dir': args.fromRun });
    runId = path.basename(runDir);
  } else {
    selected = selectTopic({ auto: false, pillar: args.pillar, topic: args.topic, record: false });
    runId = `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${Math.random().toString(36).slice(2, 6)}`;
    const targetDir = args.outDir
      ? path.resolve(ROOT, args.outDir)
      : path.join(RUNS_ROOT, `${runId}-${slugify(selected.pillar)}-${slugify(selected.topic)}`);
    if (fs.existsSync(targetDir) && fs.readdirSync(targetDir).length > 0) {
      throw new Error(`Run directory ${targetDir} exists and is not empty. Pick a new --out-dir.`);
    }
    runDir = resolveRunDir({ 'out-dir': targetDir });
    console.log(`\n🎯 Selected Topic: [${selected.pillar}] ${selected.topic}`);
  }
  const publicDir = path.join(runDir, 'public');
  const outMp4 = path.join(runDir, 'reel.mp4');
  console.log(`📁 Run Directory: ${runDir}`);

  const pillarArgs = ['--pillar', args.pillar || selected?.pillar, '--out-dir', runDir];
  if (!args.fromRun) {
    const topic = selected.topic;
    const specPath = path.join(runDir, 'spec.json');
    if (args.specFile) {
      // Hand-written spec: skip the LLM stage entirely.
      const given = JSON.parse(fs.readFileSync(path.resolve(ROOT, args.specFile), 'utf8'));
      if (!Array.isArray(given.beats) || given.beats.length < 3) throw new Error('--spec-file needs a beats[] array (>= 3 beats)');
      given.pillar = given.pillar || args.pillar || selected?.pillar;
      given.topic = given.topic || topic;
      fs.writeFileSync(specPath, JSON.stringify(given, null, 2));
      console.log(`✍️  Using hand-written spec: ${args.specFile}`);
    } else {
      runChild('generate-spec', ['scripts/generate-spec.mjs', '--topic', topic, ...pillarArgs]);
    }
    if (!fs.existsSync(specPath)) throw new Error(`Spec missing at ${specPath}`);
    fs.copyFileSync(specPath, path.join(runDir, 'reel-spec.json'));
    runChild('generate-voice', ['scripts/generate-voice.mjs', ...pillarArgs, ...(args.voice ? ['--voice', args.voice] : [])]);
    runChild('generate-social', ['scripts/generate-social.mjs', ...pillarArgs]);
  }

  const voicePath = path.join(runDir, 'voiceover.wav');
  if (!fs.existsSync(voicePath)) throw new Error(`voiceover.wav missing in ${runDir}`);
  const { spec, timestamps } = readRunInputs(runDir);
  const specHash = sha12File(path.join(runDir, 'spec.json'));
  const audioHash = sha12File(voicePath);
  const pillar = spec.pillar || args.pillar || selected?.pillar;
  const topic = spec.topic || selected?.topic || args.topic;

  const { prepareTtsText } = await import('./generate-voice.mjs');
  const tl = buildTimeline(spec, timestamps.durationSec, args.segSec, prepareTtsText);
  const checks = timelineChecks(tl);
  printTimeline(tl, checks);

  // ---- Plates -------------------------------------------------------------
  const plateSet = await obtainPlates({ args, runDir, tl, pillar, topic, spec });
  const warnings = [];
  if (plateSet.files.length < tl.segCount) {
    warnings.push(`${plateSet.files.length} plates for ${tl.segCount} scenes; reusing plates in a cycle`);
    console.warn(`⚠ ${warnings.at(-1)}`);
  }
  if (new Set(plateSet.files.map(sha12File)).size < PLATE_MIN_DISTINCT) {
    throw new Error(`Need at least ${PLATE_MIN_DISTINCT} distinct plates; found ${plateSet.files.length}.`);
  }

  // ---- Public dir (per-run) ----------------------------------------------
  fs.mkdirSync(path.join(publicDir, 'plates'), { recursive: true });
  for (const file of ['voiceover.wav', 'ambient.wav', 'pop.wav']) {
    const src = path.join(runDir, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(publicDir, file));
  }
  tl.segments.forEach((s, i) => {
    fs.copyFileSync(plateSet.files[i % plateSet.files.length], path.join(publicDir, s.plateFile));
  });
  const plateHashes = tl.segments.map((s) => sha12File(path.join(publicDir, s.plateFile)));

  const props = buildProps({
    runId,
    tl,
    hasAmbient: fs.existsSync(path.join(publicDir, 'ambient.wav')),
    hasPop: fs.existsSync(path.join(publicDir, 'pop.wav')),
  });
  const propsPath = path.join(runDir, 'flow-props.json');
  atomicWriteJson(propsPath, props);

  // ---- Duplicate gate ------------------------------------------------------
  const priors = priorManifests(runDir).filter(({ m }) => !(args.rerender && m.topic === topic));
  const dup = priors.find(({ m }) => (specHash && m.specHash === specHash) || (audioHash && m.audioHash === audioHash));
  if (dup) throw new Error(`Duplicate specHash/audioHash detected (matches ${dup.dir}). Aborting before render.`);

  // ---- Render --------------------------------------------------------------
  runRender(
    [
      'remotion', 'render', 'remotion/src/index.ts', 'FlowReel', outMp4,
      `--public-dir=${publicDir}`, `--props=${propsPath}`,
      '--bundle-cache=false', '--overwrite', '--concurrency=2',
    ],
    RENDER_TIMEOUT_MS
  );

  // ---- Review artifacts ----------------------------------------------------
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
      warnings.push(`${label} generation failed: ${err.message}`);
      if (fs.existsSync(out)) fs.rmSync(out, { force: true });
    }
  }

  // ---- Manifest ------------------------------------------------------------
  const voiceId = args.voice || spec.voiceId || timestamps.voiceId || 'HC';
  const manifest = {
    runId,
    composition: 'FlowReel',
    pillar,
    topic,
    voiceId,
    voiceProfileId: timestamps.voiceProfileId ?? null,
    sourceScriptId: null,
    specHash,
    audioHash,
    plateHashes,
    segmentCount: tl.segCount,
    segSec: args.segSec,
    durationSec: timestamps.durationSec,
    createdAt: new Date().toISOString(),
  };
  atomicWriteJson(path.join(runDir, 'manifest.json'), manifest);

  // ---- Measured self-evaluation -------------------------------------------
  const evalChecks = {};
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
  evalChecks.mp4Ok = Boolean(mp4Info) && fs.statSync(outMp4).size > 100_000 && Number.isFinite(mp4Dur);
  evalChecks.videoDimsOk = measured.width === 1080 && measured.height === 1920;
  evalChecks.fpsOk = measured.avgFrameRate === '30/1';
  evalChecks.singleAudioOk = aStreams.length === 1;

  const audioProbe = JSON.parse(sh(FFPROBE, ['-v', 'error', '-show_format', '-of', 'json', voicePath]).stdout);
  const audioDur = Number(audioProbe?.format?.duration);
  measured.audioDurationSec = audioDur;
  evalChecks.durationSyncOk = evalChecks.mp4Ok && Math.abs(mp4Dur - audioDur) <= AUDIO_MUX_TOLERANCE_SEC;

  try {
    const r = sh(FFMPEG, ['-hide_banner', '-nostats', '-i', outMp4, '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
    const block = r.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/);
    const lufs = block ? Number(JSON.parse(block[0]).input_i) : NaN;
    measured.loudnessLufs = Number.isFinite(lufs) ? lufs : null;
    evalChecks.loudnessOk = Number.isFinite(lufs) && lufs >= LOUDNESS_LUFS_RANGE[0] && lufs <= LOUDNESS_LUFS_RANGE[1];
  } catch (err) {
    warnings.push(`loudness measurement failed: ${err.message}`);
    evalChecks.loudnessOk = false;
  }

  try {
    const r = sh(FFMPEG, ['-hide_banner', '-nostats', '-i', outMp4, '-af', 'silencedetect=noise=-50dB:d=2', '-f', 'null', '-']);
    const longSilences = [...r.stderr.matchAll(/silence_duration: ([\d.]+)/g)].map((m) => Number(m[1])).filter((d) => d > 2);
    measured.silenceSegmentsOver2s = longSilences.length;
    evalChecks.noSilenceOk = longSilences.length === 0;
  } catch (err) {
    warnings.push(`silencedetect failed: ${err.message}`);
    evalChecks.noSilenceOk = false;
  }

  const frameHashes = [];
  if (evalChecks.mp4Ok) {
    [0.5, mp4Dur / 2, Math.max(mp4Dur - 1, 1)].forEach((t, i) => {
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
  evalChecks.frameMotionOk = measured.distinctFrameHashes >= 2;

  evalChecks.wavOk = fs.statSync(voicePath).size > 1000;
  evalChecks.durOk = timestamps.durationSec >= 15 && timestamps.durationSec <= 45;
  evalChecks.platesOk = tl.segments.every((s) => {
    const p = path.join(publicDir, s.plateFile);
    return fs.existsSync(p) && fs.statSync(p).size > 0;
  });
  evalChecks.platesDistinctOk = new Set(plateHashes).size >= PLATE_MIN_DISTINCT;
  evalChecks.captionsCoverOk = checks.captionsCoverOk;
  evalChecks.captionGapsOk = checks.gapsOk;
  evalChecks.cardWindowOk = checks.cardWindowOk;
  evalChecks.cardCaptionsCleanOk = checks.cardCaptionsCleanOk;
  measured.captionCoverage = Number(checks.coverage.toFixed(3));
  measured.maxCaptionGapSec = checks.maxGapSec;

  const socialText = fs.existsSync(path.join(runDir, 'social-publish.txt'))
    ? fs.readFileSync(path.join(runDir, 'social-publish.txt'), 'utf8')
    : '';
  const bannedHits = scanBanned(
    { spec: JSON.stringify(spec), captions: JSON.stringify(props.captions), 'social-publish.txt': socialText },
    topic
  );
  measured.bannedHits = bannedHits.length;
  evalChecks.noBanned = bannedHits.length === 0;

  evalChecks.isUnique = !priors.some(({ m }) => (specHash && m.specHash === specHash) || (audioHash && m.audioHash === audioHash));
  const curNarration = specParts(spec).narration;
  const maxSim = loadPriorSpecs(PRIOR_SPEC_LIMIT, runDir).filter((p) => !(args.rerender && p.topic === topic)).reduce((mx, p) => Math.max(mx, jaccard(curNarration, p.narration)), 0);
  measured.maxNarrationJaccard = Number(maxSim.toFixed(3));
  evalChecks.jaccardOk = maxSim < NARRATION_JACCARD_MAX;
  evalChecks.slugSyncOk = spec.pillar === pillar && normalize(spec.topic) === normalize(topic);

  const verdict = Object.values(evalChecks).every(Boolean) ? 'PASS' : 'NEEDS_FIX';

  let usageRecordedVia = null;
  if (verdict === 'PASS' && !args.fromRun && !args.rerender && selected && recordUsage) {
    recordUsage({ pillar: selected.pillar, topic: selected.topic }, { sourceScriptId: null, runId });
    usageRecordedVia = 'planner.recordUsage';
  }

  const selfEval = {
    verdict,
    runId,
    pillar,
    topic,
    usageRecordedVia,
    checks: evalChecks,
    measured,
    warnings,
    durationSec: timestamps.durationSec,
    segmentCount: tl.segCount,
    resolution: '1080x1920',
    fps: 30,
    thresholds: { audioMuxToleranceSec: AUDIO_MUX_TOLERANCE_SEC, loudnessLufs: LOUDNESS_LUFS_RANGE, narrationJaccardMax: NARRATION_JACCARD_MAX },
  };
  atomicWriteJson(path.join(runDir, 'self-evaluation.json'), selfEval);
  const rows = Object.entries(evalChecks).map(([k, v]) => `- **${k}:** ${v}`).join('\n');
  fs.writeFileSync(
    path.join(runDir, 'self-evaluation.md'),
    `# Self-Evaluation (${verdict})\n\n- **Run ID:** ${runId}\n- **Pillar / Topic:** ${pillar} / ${topic}\n- **Duration:** ${timestamps.durationSec}s\n- **Scenes:** ${tl.segCount}\n\n## Checks\n${rows}\n`
  );

  if (verdict !== 'PASS') {
    console.error(`\n❌ NEEDS_FIX. See ${path.join(runDir, 'self-evaluation.json')}`);
    process.exit(2);
  }
  console.log(`\n✅ Done! Saved all artifacts + self-evaluation (PASS) to ${runDir}`);
}

const normalize = (s) => tokenize(s).join(' ');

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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }
  if (args.dryRun) {
    if (!args.fromRun) throw new Error('--dry-run requires --from-run <dir>');
    const c = await runDry(args);
    if (!(c.captionsCoverOk && c.gapsOk && c.cardWindowOk && c.cardCaptionsCleanOk)) process.exit(2);
    return;
  }
  await runFull(args);
}

// Only run when executed directly, so tests can import buildTimeline/chunkWords.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
