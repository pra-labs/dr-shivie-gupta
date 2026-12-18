import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..', '..');
export const RUNS_ROOT = path.join(ROOT, 'output', 'runs');
export const PILLARS = ['numerology', 'reiki', 'tarot', 'astrology', 'mythology', 'counselling'];

/** Minimal `--key value` / `--key=value` / `--flag` parser. */
export function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    if (eq > 0) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) {
      flags[arg.slice(2)] = argv[++i];
    } else {
      flags[arg.slice(2)] = true;
    }
  }
  return flags;
}

/** Run dir comes from --out-dir or RUN_DIR; never from the shared output/ root. */
export function resolveRunDir(flags) {
  const raw = flags['out-dir'] || process.env.RUN_DIR;
  if (!raw || raw === true) {
    throw new Error('Run directory required: pass --out-dir <dir> or set RUN_DIR (shared output/ root is not used).');
  }
  const dir = path.resolve(ROOT, String(raw));
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function atomicWriteFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp-${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, filePath);
}

export function atomicWriteJson(filePath, value) {
  atomicWriteFile(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

export function sha12(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
}

export function sha12File(filePath) {
  return fs.existsSync(filePath) ? sha12(fs.readFileSync(filePath)) : null;
}

/** Resolve ffmpeg/ffprobe: env override, then PATH, then common Homebrew locations. */
export function findBin(name) {
  const envKey = `${name.toUpperCase()}_PATH`;
  if (process.env[envKey] && fs.existsSync(process.env[envKey])) return process.env[envKey];
  try {
    const found = execFileSync('which', [name], { encoding: 'utf8' }).trim();
    if (found) return found;
  } catch {
    // fall through
  }
  for (const dir of ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin']) {
    const candidate = path.join(dir, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(`${name} not found. Install it or set ${envKey}.`);
}

export function runBin(bin, args, opts = {}) {
  return spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
}

// ---- Brand / content guards -------------------------------------------------

export const BANNED_ALWAYS = [/samvad\s*urja/i, /संवाद\s*ऊर्जा/, /98378[\s-]*91692/, /drshiviegupta\.com/i];
export const BANNED_MULANK6 = [
  /मूलांक\s*6(?!\d)/,
  /mulank\s*6(?!\d)/i,
  /6\s*[•·]\s*15\s*[•·]\s*24/,
  /मेरी\s*6(?!\d)/,
  /\b6\s*,\s*15\s*(?:,|या|or|and)\s*24\b/i,
];

export function isMulank6Topic(topic) {
  return /mulank\s*6(?!\d)|मूलांक\s*6(?!\d)/i.test(String(topic || ''));
}

/** texts: { label: string }. Returns [{label, pattern}] for every banned hit. */
export function scanBanned(texts, topic) {
  const patterns = isMulank6Topic(topic) ? BANNED_ALWAYS : [...BANNED_ALWAYS, ...BANNED_MULANK6];
  const hits = [];
  for (const [label, text] of Object.entries(texts)) {
    if (typeof text !== 'string') continue;
    for (const re of patterns) {
      if (re.test(text)) hits.push({ label, pattern: String(re) });
    }
  }
  return hits;
}

// ---- Token similarity ---------------------------------------------------------

export function tokenize(str) {
  return (String(str || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []);
}

export function jaccard(a, b) {
  const A = new Set(tokenize(a));
  const B = new Set(tokenize(b));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Remove mandatory contact boilerplate so CTA similarity measures only the creative part. */
export function stripContact(text) {
  return String(text || '')
    .replace(/[\w.+-]+@(?:shiviehealing|drshiviegupta)\.com/gi, ' ')
    .replace(/\+?\s*91[\s-]*96345[\s-]*12156|96345[\s-]*12156/g, ' ')
    .replace(/\+?\s*91[\s-]*98378[\s-]*91692|98378[\s-]*91692/g, ' ')
    .replace(/shiviehealing\.com|drshiviegupta\.com/gi, ' ')
    .replace(/14416/g, ' ')
    .replace(/tele-?\s*manas|टेली[-\s]*मानस/gi, ' ')
    .replace(/डॉ\.?\s*शिवी\s*गुप्ता|dr\.?\s*shivie\s*gupta/gi, ' ');
}

export function specParts(spec) {
  const beats = Array.isArray(spec?.beats) ? spec.beats : [];
  const narr = (b) => String(b?.narration || b?.text || '');
  return {
    hook: narr(beats[0]),
    cta: stripContact(narr(beats[beats.length - 1])),
    narration: beats.map(narr).join(' '),
    topic: spec?.topic || '',
  };
}

/** Newest-first list of prior run specs (excluding excludeDir). */
export function loadPriorSpecs(limit = 20, excludeDir = null) {
  if (!fs.existsSync(RUNS_ROOT)) return [];
  const skip = excludeDir ? path.resolve(excludeDir) : null;
  const out = [];
  const entries = fs.readdirSync(RUNS_ROOT, { withFileTypes: true }).filter((e) => e.isDirectory());
  entries.sort((a, b) => (a.name < b.name ? 1 : -1));
  for (const entry of entries) {
    const dir = path.join(RUNS_ROOT, entry.name);
    if (skip && path.resolve(dir) === skip) continue;
    const specPath = path.join(dir, 'spec.json');
    if (!fs.existsSync(specPath)) continue;
    // Only completed runs count as priors; abandoned/failed runs must not block new scripts.
    if (!fs.existsSync(path.join(dir, 'manifest.json'))) continue;
    try {
      const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
      out.push({ run: entry.name, topic: spec.topic, ...specParts(spec) });
    } catch {
      // ignore unreadable prior specs
    }
    if (out.length >= limit) break;
  }
  return out;
}

export function readJsonSafe(filePath, fallback = null) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}
