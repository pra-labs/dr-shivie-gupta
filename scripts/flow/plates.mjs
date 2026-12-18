// Flow plate generation: scene prompts via local Ollama, SDXL rendering on a Colab T4.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { findBin, atomicWriteJson } from '../lib/common.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GEN_SCRIPT = path.join(HERE, '..', 'colab', 'gen_plates.py');
const OLLAMA_URL = 'http://127.0.0.1:11434/api/generate';
const REMOTE_DIR = '/content';

export const FLOW_STYLE =
  'flat editorial illustration, painterly gouache texture, warm muted palette of terracotta, sage green, cream and dusty teal, soft golden window light, flowing translucent ribbons of light, calm serene mood, Indian setting, vertical 9:16 composition, subject centred with empty space at the lower third for captions, no text, no letters, no watermark';

export const FLOW_NEGATIVE =
  'text, letters, watermark, logo, signature, photo, photorealistic, 3d render, deformed hands, extra fingers, extra limbs, distorted face, blurry, lowres, cropped head, nsfw';

// Hand-written fallback scenes, grouped by pillar. Each group has 12 distinct prompts.
const FALLBACK_GROUPS = {
  wellness: [
    'a woman in her 30s sitting in an armchair by a rainy window, looking tired, medium shot, soft grey morning light',
    'an older woman smiling while talking on a phone call at a sunlit kitchen table, medium close-up, cream kurta',
    'a person sitting calmly on a sofa with eyes closed and hands resting on knees, wide shot, late afternoon light, plants nearby',
    'empty cosy counselling room with two armchairs, potted plants and a low table with a glass of water, wide shot, warm lamplight',
    'a man in a dusty teal shirt staring at a tangle of wool on his lap, close-up, dim evening room',
    'a young woman stretching by an open window at sunrise, flowing curtains, medium wide shot, sage green wall',
    'two hands holding a warm cup of tea beside an open book on a wooden table, close-up, golden window light',
    'a woman sitting cross-legged on a rug, shoulders relaxed, incense smoke curling upward, medium shot, terracotta walls',
    'a tired father resting his head against a doorframe in a quiet hallway, medium shot, cool blue dusk light',
    'a grandmother gently holding a child hand in a courtyard with marigold pots, medium shot, soft morning haze',
    'a woman standing at a balcony railing looking at the city skyline at dusk, wide shot, calm expression',
    'a sleepless woman sitting up in bed under a blanket, dim bedside lamp, medium close-up, cream bedding',
  ],
  guidance: [
    'a woman in a cream saree sitting before a low table with a candle and a deck of tarot cards, medium shot, warm lamplight',
    'a man looking up at a night sky where stars form soft glowing lines, wide shot, silhouette on a rooftop',
    'an open ledger with numbers and a pencil on a wooden desk beside a potted plant, close-up, morning window light',
    'a woman holding a small brass astrolabe by a window, medium close-up, sage green curtains',
    'a person sitting at a desk with a notebook and a calm focused expression, medium shot, teal accent wall',
    'a woman studying a wall calendar with circled dates on a dining table, medium shot, soft afternoon light',
    'a pair of hands shuffling tarot cards over a terracotta cloth, close-up, dim golden light',
    'an older man smiling thoughtfully while seated in a wicker chair on a verandah, medium shot',
    'a woman standing at a window with a gentle smile, ribbons of light drifting through the room, medium wide shot',
    'a young man in a navy kurta looking at a star chart pinned to a wall, medium shot, warm lamp',
    'a woman sitting by a lake at dawn, the sky reflected on still water, wide shot, muted teal palette',
    'a woman writing a letter at a small desk under a hanging lantern, medium close-up, cream walls',
  ],
  myth: [
    'a serene temple courtyard at dawn with a single lamp on the steps, wide shot, soft mist',
    'an elderly storyteller seated under a banyan tree with listeners at her feet, medium wide shot, golden hour',
    'a woman in a flowing terracotta saree walking along a river bank at sunrise, wide shot',
    'a child listening wide-eyed to an old man reading from a palm-leaf manuscript, medium close-up',
    'a lotus pond at dusk with floating lamps and an empty foreground, wide shot, calm water',
    'a woman sitting on temple steps with eyes closed and hands folded, medium shot, morning light',
    'a carved stone doorway framed by marigold garlands, empty and quiet, medium shot',
    'two women sharing a quiet conversation on a rooftop at evening, medium wide shot, soft lamplight',
    'a man offering a flower at a small shrine in a courtyard, medium shot, sage walls',
    'a solitary sage-like figure seen from behind, facing a misty mountain range, wide shot',
    'a family sitting in a circle on a rug listening to a story, warm lantern light, medium wide shot',
    'a woman tending a small clay diya in a dim room, close-up, warm glow on her face',
  ],
};

const FALLBACK_VARIANTS = ['close-up framing', 'wide establishing framing', 'early morning light', 'late evening light'];

function pillarGroup(pillar) {
  const p = String(pillar || '').toLowerCase();
  if (p === 'mythology') return 'myth';
  if (['tarot', 'astrology', 'numerology'].includes(p)) return 'guidance';
  return 'wellness';
}

function fallbackPrompts(topic, pillar, count) {
  const list = FALLBACK_GROUPS[pillarGroup(pillar)];
  const hash = crypto.createHash('sha1').update(String(topic ?? '')).digest();
  const offset = hash.readUInt32BE(0) % list.length;
  const out = [];
  for (let i = 0; i < count; i++) {
    const base = list[(offset + i) % list.length];
    const cycle = Math.floor(i / list.length);
    out.push(cycle === 0 ? base : `${base}, ${FALLBACK_VARIANTS[(cycle - 1) % FALLBACK_VARIANTS.length]}`);
  }
  return out;
}

function validatePrompts(raw, count) {
  const arr = raw && Array.isArray(raw.prompts) ? raw.prompts : null;
  if (!arr || arr.length !== count) throw new Error(`expected ${count} prompts, got ${arr ? arr.length : 'none'}`);
  const out = arr.map((s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : ''));
  if (out.some((s) => !s || s.split(' ').length >= 40)) throw new Error('empty or over-long prompt');
  if (new Set(out.map((s) => s.toLowerCase())).size !== count) throw new Error('duplicate prompts');
  return out;
}

function buildSystemPrompt({ topic, pillar, segments, count }) {
  const lines = segments
    .slice(0, 16)
    .map((s, i) => `${i + 1}. ${String(s?.text ?? s ?? '').replace(/\s+/g, ' ').slice(0, 280)}`)
    .join('\n');
  return [
    `Write exactly ${count} English scene prompts for vertical 9:16 editorial illustrations for a Hindi wellness video.`,
    `Topic: ${topic}. Pillar: ${pillar}.`,
    `Prompt i should visualise the emotion or idea of narration segment ((i-1) mod ${segments.length}) + 1 below.`,
    'Vary subjects, framing (close, medium, wide), room or setting, time of day and clothing colours. Never repeat a subject or setting.',
    'Each prompt: under 40 words, one single image, no text, letters, signs, screens with writing, no brand names, no real people.',
    'Narration segments:',
    lines,
    `Return only JSON: {"prompts": [ ...exactly ${count} strings... ]}`,
  ].join('\n');
}

async function callOllama(body, timeoutMs) {
  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`ollama HTTP ${res.status}`);
  const data = await res.json();
  return String(data.response ?? '');
}

// Scene prompts for each plate. Uses local Ollama (OLLAMA_MODEL, default gemma4:12b);
// falls back to hand-written templates on any failure, so it never throws.
export async function buildScenePrompts({ topic, pillar, segments = [], count }) {
  const n = Math.max(1, Math.floor(Number(count) || 0));
  const model = process.env.OLLAMA_MODEL || 'gemma4:12b';
  const system = buildSystemPrompt({ topic, pillar, segments, count: n });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const text = await callOllama(
        {
          model,
          prompt: system,
          stream: false,
          format: 'json',
          think: false, // gemma4 is a thinking model; without this, num_predict is spent on reasoning and the response comes back empty
          keep_alive: '30m',
          options: {
            temperature: 0.9,
            seed: Math.floor(Math.random() * 2 ** 31),
            num_predict: 900,
            num_ctx: 4096,
          },
        },
        120000,
      );
      return validatePrompts(JSON.parse(text), n);
    } catch (err) {
      console.error(`[plates] scene prompt attempt ${attempt + 1} failed: ${err.message}`);
    }
  }
  console.error('[plates] using fallback scene templates');
  return fallbackPrompts(topic, pillar, n);
}

// Writes <runDir>/plate-prompts.json in the gen_plates.py input format. Returns the path.
export function writePlatePromptsFile(runDir, prompts, { seedBase } = {}) {
  const seed = Number.isInteger(seedBase) ? seedBase : 1 + Math.floor(Math.random() * 1_000_000);
  fs.mkdirSync(runDir, { recursive: true });
  const file = path.join(runDir, 'plate-prompts.json');
  atomicWriteJson(file, {
    style: FLOW_STYLE,
    negative: FLOW_NEGATIVE,
    prompts,
    seedBase: seed,
    width: 768,
    height: 1344,
    steps: 28,
    guidance: 6.5,
  });
  return file;
}

export function listPlates(dir) {
  if (!dir || !fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^plate-\d+\.png$/.test(f))
    .sort()
    .map((f) => path.join(dir, f));
}

function resolveColabBin() {
  try {
    const found = findBin('colab');
    if (found && fs.existsSync(found)) return found;
  } catch {
    // fall through to the default install location
  }
  const local = path.join(os.homedir(), '.local', 'bin', 'colab');
  return fs.existsSync(local) ? local : null;
}

function runColab(bin, args, timeout) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) {
        const tail = String(stderr || err.message).trim().split('\n').slice(-3).join(' | ').slice(0, 300);
        return reject(new Error(`colab ${args[0]}: ${tail}`));
      }
      resolve(stdout);
    });
  });
}

// Colab path. `colab run` cannot move files in or out, so this uses the session commands:
//   colab new --gpu T4 -s <session>                         (GPU T4 only; never --high-mem)
//   colab upload <runDir>/plate-prompts.json /content/plate-prompts.json -s <session>
//   colab exec -f <gen_plates.py> -s <session> --timeout 600 --env PLATES_PROMPTS=... --env PLATES_OUT=...
//   colab download /content/plates/plate-NN.png <runDir>/plates/plate-NN.png -s <session>   (per plate)
//   colab stop -s <session>                                  (always, in finally)
// `colab exec -f` is assumed to take a local file path (unverified: no session was started).
export async function generatePlatesColab(runDir, { timeoutMs = 25 * 60 * 1000 } = {}) {
  const platesDir = path.join(runDir, 'plates');
  const promptsPath = path.join(runDir, 'plate-prompts.json');
  const bin = resolveColabBin();
  if (!bin) return { ok: false, plates: [], reason: 'colab CLI not found' };
  if (!fs.existsSync(promptsPath)) return { ok: false, plates: [], reason: `missing ${promptsPath}` };
  if (!fs.existsSync(GEN_SCRIPT)) return { ok: false, plates: [], reason: `missing ${GEN_SCRIPT}` };

  let count;
  try {
    count = JSON.parse(fs.readFileSync(promptsPath, 'utf8')).prompts.length;
  } catch (err) {
    return { ok: false, plates: [], reason: `bad plate-prompts.json: ${err.message}` };
  }

  const session = `plates-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
  const deadline = Date.now() + timeoutMs;
  const left = () => Math.max(1000, deadline - Date.now());

  try {
    await runColab(bin, ['new', '--gpu', 'T4', '-s', session], Math.min(left(), 5 * 60 * 1000));
    await runColab(bin, ['upload', promptsPath, `${REMOTE_DIR}/plate-prompts.json`, '-s', session], Math.min(left(), 5 * 60 * 1000));
    await runColab(
      bin,
      [
        'exec', '-f', GEN_SCRIPT, '-s', session, '--timeout', '600',
        '--env', `PLATES_PROMPTS=${REMOTE_DIR}/plate-prompts.json`,
        '--env', `PLATES_OUT=${REMOTE_DIR}/plates`,
      ],
      left(),
    );
    fs.mkdirSync(platesDir, { recursive: true });
    for (let i = 0; i < count; i++) {
      const name = `plate-${String(i).padStart(2, '0')}.png`;
      await runColab(
        bin,
        ['download', `${REMOTE_DIR}/plates/${name}`, path.join(platesDir, name), '-s', session],
        Math.min(left(), 5 * 60 * 1000),
      );
    }
    const plates = listPlates(platesDir);
    if (plates.length !== count) {
      return { ok: false, plates, reason: `expected ${count} plates, got ${plates.length}` };
    }
    return { ok: true, plates };
  } catch (err) {
    return { ok: false, plates: listPlates(platesDir), reason: err.message };
  } finally {
    try {
      await runColab(bin, ['stop', '-s', session], 60 * 1000);
    } catch {
      // session may never have been created; nothing to clean up
    }
  }
}
