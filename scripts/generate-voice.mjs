import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, parseFlags, resolveRunDir, atomicWriteFile, atomicWriteJson } from './lib/common.mjs';

const VOICE_STUDIO_DEFAULT_URL = 'http://127.0.0.1:3900';
const PROFILES_TIMEOUT_MS = 8000;
const GENERATE_TIMEOUT_MS = 180000;
const GENERATE_ATTEMPTS = 3; // 1 + 2 retries
const CHARS_PER_SEC = 13; // Devanagari reading rate (12-14 chars/sec)
const MIN_RMS = 0.002; // ~ -54 dBFS; below this the take is treated as silent
const MAX_CLIP_RATIO = 0.01;

const VOICE_GALLERY = {
  HN: { id: 'HN', profileId: '3b850991', name: 'Hindi Narrator' },
  HE: { id: 'HE', name: 'Hindi Explainer' },
  HC: { id: 'HC', profileId: '88505d89', name: 'Hindi Companion', speed: 0.88 },
};

// ---- Errors -------------------------------------------------------------------

class VoiceStudioError extends Error {
  constructor(message, { retryable = false } = {}) {
    super(message);
    this.name = 'VoiceStudioError';
    this.retryable = retryable;
  }
}

// ---- Text preparation (TTS-facing) ---------------------------------------------

const HINDI_UNITS = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस',
  'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

const DIGIT_WORDS = ['शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ'];

function digitsToWords(digits) {
  return [...digits].map((d) => DIGIT_WORDS[Number(d)]).join(' ');
}

/** 0-999 to Hindi words; longer or zero-padded runs are read digit by digit. */
function numberToHindi(digits) {
  if (digits.length > 3 || (digits.length > 1 && digits[0] === '0')) return digitsToWords(digits);
  const n = Number(digits);
  if (n < 100) return HINDI_UNITS[n];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const head = `${hundreds === 1 ? 'एक' : HINDI_UNITS[hundreds]} सौ`;
  return rest ? `${head} ${HINDI_UNITS[rest]}` : head;
}

/**
 * Expand narration into the exact text sent to Voice Studio.
 * Phone numbers, helpline numbers and the website are spelled out; other digit runs become Hindi words.
 */
export function prepareTtsText(raw) {
  let t = String(raw ?? '');
  t = t.replace(/Tele-MANAS\s*14416/gi, 'टेली-मानस एक चार चार एक छह');
  t = t.replace(/\b14416\b/g, 'एक चार चार एक छह');
  t = t.replace(/[\w.+-]+@shiviehealing\.com/gi, '');
  t = t.replace(/shiviehealing\.com/gi, 'शिवी हीलिंग डॉट कॉम');
  t = t.replace(/(?:\+91[\s-]*)?96345[\s-]*12156/g, 'नौ छह तीन चार पाँच, एक दो एक पाँच छह');
  t = t.replace(/डॉ\.\s*/g, 'डॉक्टर ');
  t = t.replace(/\bDr\.\s*/g, 'डॉक्टर ');
  t = t.replace(/\bTele-MANAS\b/gi, 'टेली-मानस');
  t = t.replace(/\d+/g, (m) => numberToHindi(m));
  return t.replace(/[ \t]+/g, ' ').trim();
}

function devanagariCount(text) {
  return (String(text).match(/[ऀ-ॿ]/gu) || []).length;
}

// ---- WAV parsing & validation ---------------------------------------------------

function parseWav(buf, label) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new VoiceStudioError(`Voice Studio returned a non-WAV payload for ${label} (${buf.length} bytes)`);
  }
  let fmt = null;
  let data = null;
  let offset = 12;
  while (offset + 8 <= buf.length && !(fmt && data)) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === 'fmt ' && body + 16 <= buf.length) {
      let audioFormat = buf.readUInt16LE(body);
      if (audioFormat === 0xfffe && size >= 26 && body + 26 <= buf.length) audioFormat = buf.readUInt16LE(body + 24);
      fmt = {
        audioFormat,
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        byteRate: buf.readUInt32LE(body + 8),
        blockAlign: buf.readUInt16LE(body + 12),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === 'data') {
      data = { start: body, size: Math.min(size, buf.length - body) };
    }
    offset = body + size + (size % 2);
  }
  if (!fmt || !data) throw new VoiceStudioError(`WAV for ${label} is missing fmt or data chunk`);
  return { ...fmt, ...data, durationSec: data.size / fmt.byteRate };
}

/** Decode interleaved samples into floats; supports PCM 8/16/24/32 and float32. */
function readSamples(buf, wav) {
  const { audioFormat, bitsPerSample: bits, start, size } = wav;
  const bytes = bits / 8;
  const count = Math.floor(size / bytes);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const o = start + i * bytes;
    if (audioFormat === 1) {
      if (bits === 8) out[i] = (buf[o] - 128) / 128;
      else if (bits === 16) out[i] = buf.readInt16LE(o) / 32768;
      else if (bits === 24) out[i] = buf.readIntLE(o, 3) / 8388608;
      else if (bits === 32) out[i] = buf.readInt32LE(o) / 2147483648;
      else throw new VoiceStudioError(`Unsupported PCM bit depth ${bits}`);
    } else if (audioFormat === 3 && bits === 32) {
      out[i] = buf.readFloatLE(o);
    } else {
      throw new VoiceStudioError(`Unsupported WAV format ${audioFormat} at ${bits}-bit`);
    }
  }
  return out;
}

/** Throws a named error if the Voice Studio WAV is unusable; returns its stats. */
export function validateVoiceWav(buf, expectedSec, label = 'voiceover') {
  const wav = parseWav(buf, label);
  if (wav.sampleRate < 8000 || wav.sampleRate > 96000) {
    throw new VoiceStudioError(`${label}: insane sample rate ${wav.sampleRate} Hz`);
  }
  if (wav.channels < 1 || wav.channels > 2) throw new VoiceStudioError(`${label}: unexpected channel count ${wav.channels}`);

  const samples = readSamples(buf, wav);
  if (samples.length === 0) throw new VoiceStudioError(`${label}: WAV contains no audio samples`);

  let sumSq = 0;
  let clipped = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    const a = Math.abs(v);
    sumSq += v * v;
    if (a >= 0.999) clipped++;
    if (a > peak) peak = a;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  if (rms < MIN_RMS) {
    throw new VoiceStudioError(`${label}: audio is silent (RMS ${rms.toExponential(2)} < ${MIN_RMS})`);
  }
  const clipRatio = clipped / samples.length;
  if (clipRatio > MAX_CLIP_RATIO) {
    throw new VoiceStudioError(`${label}: heavy clipping (${(clipRatio * 100).toFixed(2)}% of samples at full scale)`);
  }

  const durationSec = Number(wav.durationSec.toFixed(3));
  if (expectedSec > 0 && (durationSec < 0.5 * expectedSec || durationSec > 2 * expectedSec)) {
    throw new VoiceStudioError(
      `${label}: duration ${durationSec}s outside 0.5x-2x of expected ~${expectedSec.toFixed(1)}s for this text`
    );
  }
  return { durationSec, sampleRate: wav.sampleRate, channels: wav.channels, bitsPerSample: wav.bitsPerSample, rms, peak };
}

function encodeWavMono16(samples, sampleRate = 22050) {
  const dataSize = samples.length * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buf;
}

/** ~5s loopable soft warm pad/drone. */
function buildAmbientWav(durationSec = 5, sampleRate = 22050) {
  const totalSamples = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(totalSamples);
  // Frequencies chosen to complete integer cycles over 5s for a seamless loop
  const freqs = [110, 164.8, 220, 329.6];
  const gains = [0.06, 0.035, 0.025, 0.012];
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const lfo = 0.85 + 0.15 * Math.sin((2 * Math.PI * t) / durationSec);
    let val = 0;
    for (let f = 0; f < freqs.length; f++) {
      const exactCycles = Math.round(freqs[f] * durationSec) / durationSec;
      val += gains[f] * Math.sin(2 * Math.PI * exactCycles * t);
    }
    samples[i] = val * lfo;
  }
  return encodeWavMono16(samples, sampleRate);
}

/** Short soft UI pop SFX (~80ms). */
function buildPopWav(sampleRate = 22050) {
  const durationSec = 0.08;
  const totalSamples = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(totalSamples);
  let phase = 0;
  for (let i = 0; i < totalSamples; i++) {
    const progress = i / totalSamples;
    const freq = 520 - 280 * progress;
    const env = Math.sin(Math.PI * Math.min(1, progress * 6)) * Math.exp(-progress * 6.5);
    phase += (2 * Math.PI * freq) / sampleRate;
    samples[i] = 0.35 * env * Math.sin(phase);
  }
  return encodeWavMono16(samples, sampleRate);
}

// ---- Voice Studio client --------------------------------------------------------

function voiceStudioBaseUrl() {
  return (process.env.VOICE_STUDIO_URL || VOICE_STUDIO_DEFAULT_URL).replace(/\/+$/, '');
}

async function vsFetch(base, urlOrPath, init, { timeoutMs, label }) {
  const url = /^https?:\/\//.test(urlOrPath) ? urlOrPath : `${base}${urlOrPath}`;
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new VoiceStudioError(`Voice Studio timed out after ${timeoutMs}ms on ${label} (${base})`, { retryable: true });
    }
    throw new VoiceStudioError(`Voice Studio not running at ${base} — start it (${label}: ${err?.cause?.code || err?.message || 'fetch failed'})`, {
      retryable: true,
    });
  }
}

async function fetchProfiles(base) {
  const res = await vsFetch(base, '/profiles', {}, { timeoutMs: PROFILES_TIMEOUT_MS, label: '/profiles' });
  if (!res.ok) throw new VoiceStudioError(`Voice Studio /profiles failed: HTTP ${res.status}`, { retryable: res.status >= 500 });
  let profiles;
  try {
    profiles = await res.json();
  } catch {
    throw new VoiceStudioError(`Voice Studio /profiles returned invalid JSON at ${base}`);
  }
  if (!Array.isArray(profiles) || profiles.length === 0) {
    throw new VoiceStudioError(`Voice Studio at ${base} returned no voice profiles — create or load one first`);
  }
  return profiles;
}

/** Exact id / name match only. No silent fallback. */
export function resolveVoiceProfile(profiles, voiceId) {
  const gallery = VOICE_GALLERY[voiceId];
  if (!gallery) throw new Error(`Unknown voice "${voiceId}". Use one of: ${Object.keys(VOICE_GALLERY).join(', ')}`);
  const idKeys = [gallery.id, gallery.profileId].filter(Boolean).map((k) => k.toLowerCase());
  const byId = profiles.find((p) => idKeys.includes(String(p.id ?? '').toLowerCase()));
  if (byId) return byId;
  const nameKeys = [gallery.id, gallery.name].map((k) => k.toLowerCase());
  const byName = profiles.find((p) => nameKeys.includes(String(p.name ?? '').trim().toLowerCase()));
  if (byName) return byName;
  // Optional explicit mapping, e.g. VOICE_HC_PROFILE=<profile id or name>
  const envKey = String(process.env[`VOICE_${voiceId}_PROFILE`] ?? '').trim().toLowerCase();
  if (envKey) {
    const byEnv = profiles.find((p) => [String(p.id ?? ''), String(p.name ?? '').trim()].some((k) => k.toLowerCase() === envKey));
    if (byEnv) return byEnv;
  }
  // HE/HC have no dedicated Voice Studio profile yet: use the HN profile, loudly, and record it.
  if (voiceId !== 'HN') {
    const hn = VOICE_GALLERY.HN;
    const base = profiles.find((p) => String(p.id ?? '').toLowerCase() === hn.profileId.toLowerCase())
      ?? profiles.find((p) => String(p.name ?? '').trim().toLowerCase() === hn.name.toLowerCase());
    if (base) {
      console.error(`[Voice Studio] WARNING: no profile for "${voiceId}" (${gallery.name}); using HN "${base.name}" [${base.id}]. Set VOICE_${voiceId}_PROFILE to override.`);
      return { ...base, fallbackFrom: voiceId };
    }
  }
  const available = profiles.map((p) => `${p.name ?? '?'} [${p.id}]`).join(', ');
  throw new Error(`Voice profile "${voiceId}" (${gallery.name}) not found in Voice Studio. Available: ${available}`);
}

async function generateOnce(base, text, profile, speed = 1) {
  const form = new FormData();
  form.append('text', text);
  form.append('profile_id', profile.id);
  form.append('language', 'Hindi');
  if (speed && Math.abs(speed - 1) > 0.001) form.append('speed', String(speed));

  const res = await vsFetch(base, '/generate', { method: 'POST', body: form }, { timeoutMs: GENERATE_TIMEOUT_MS, label: '/generate' });
  if (!res.ok) {
    const body = (await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 200);
    throw new VoiceStudioError(`Voice Studio /generate failed: HTTP ${res.status}${body ? ` — ${body}` : ''}`, {
      retryable: res.status >= 500,
    });
  }

  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    const data = await res.json();
    const audioPath = data.audio_url || (data.id ? `/audio/${data.id}` : null);
    if (!audioPath) throw new VoiceStudioError('Voice Studio /generate JSON response has no audio_url or id');
    const audioRes = await vsFetch(base, audioPath, {}, { timeoutMs: 10000, label: 'audio download' });
    if (!audioRes.ok) throw new VoiceStudioError(`Voice Studio audio download failed: HTTP ${audioRes.status}`, { retryable: audioRes.status >= 500 });
    return Buffer.from(await audioRes.arrayBuffer());
  }
  return Buffer.from(await res.arrayBuffer());
}

/** Per-voice pace (VOICE_SPEED env overrides), clamped to the API's 0.5-2.0 range. */
function voiceSpeed(voiceId) {
  const raw = Number(process.env.VOICE_SPEED || VOICE_GALLERY[voiceId]?.speed || 1);
  return Number.isFinite(raw) ? Math.min(2, Math.max(0.5, raw)) : 1;
}

/** Synthesize via Voice Studio with up to 2 retries on transient failures. */
async function synthesize(text, voiceId) {
  const base = voiceStudioBaseUrl();
  const profile = resolveVoiceProfile(await fetchProfiles(base), voiceId);
  const hash = crypto.createHash('sha256').update(text).digest('hex').slice(0, 8);
  console.error(`[Voice Studio] voiceId=${voiceId} profile=${profile.id} (${profile.name}) hash=${hash}`);

  for (let attempt = 1; ; attempt++) {
    try {
      return { wav: await generateOnce(base, text, profile, voiceSpeed(voiceId)), profileId: profile.id, voiceFallbackFrom: profile.fallbackFrom ?? null };
    } catch (err) {
      if (!(err instanceof VoiceStudioError) || !err.retryable || attempt >= GENERATE_ATTEMPTS) throw err;
      console.error(`[Voice Studio] attempt ${attempt} failed (${err.message}); retrying`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

// ---- Timestamps -------------------------------------------------------------------

/** Caption timing weighted by the expanded TTS text each beat actually speaks. */
export function buildTimestamps(beats, durationSec, { voiceProfileId = null, voiceId = null, voiceFallbackFrom = null, audioFile = 'output/voiceover.wav' } = {}) {
  const weights = beats.map((beat) => {
    const spoken = prepareTtsText((beat.narration || '').trim() || (beat.caption ?? beat.text ?? ''));
    return Math.max(1, spoken.length);
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = 0;
  const captions = [];
  beats.forEach((beat, idx) => {
    const isLast = idx === beats.length - 1;
    const slice = isLast ? durationSec - cursor : (weights[idx] / totalWeight) * durationSec;
    const beatStart = cursor;
    const beatEnd = isLast ? durationSec : cursor + slice;
    cursor = Number(beatEnd.toFixed(3));
    const beatId = beat.id ?? beat.beatId ?? `beat-${idx + 1}`;

    if (Array.isArray(beat.captions) && beat.captions.length > 0) {
      const subWeights = beat.captions.map((c) => Math.max(1, (c.text || '').trim().length));
      const subTotal = subWeights.reduce((s, w) => s + w, 0);
      let subCursor = beatStart;
      beat.captions.forEach((c, cIdx) => {
        const isLastSub = cIdx === beat.captions.length - 1;
        const subSlice = isLastSub ? beatEnd - subCursor : (subWeights[cIdx] / subTotal) * (beatEnd - beatStart);
        const startSec = Number(subCursor.toFixed(3));
        const endSec = Number((isLastSub ? beatEnd : subCursor + subSlice).toFixed(3));
        subCursor = endSec;
        captions.push({
          beatId,
          text: c.text || '',
          highlightWords: Array.isArray(c.highlightWords) ? c.highlightWords : [],
          startSec,
          endSec,
        });
      });
    } else {
      captions.push({
        beatId,
        text: beat.caption ?? beat.text ?? beat.narration ?? '',
        highlightWords: Array.isArray(beat.highlightWords) ? beat.highlightWords : [],
        startSec: Number(beatStart.toFixed(3)),
        endSec: Number(beatEnd.toFixed(3)),
      });
    }
  });

  return { durationSec, audioFile, voiceId, voiceProfileId, voiceFallbackFrom, captions };
}

// ---- Main -----------------------------------------------------------------------------

function resolveOutDir(argv) {
  const flags = parseFlags(argv);
  if (flags['out-dir'] || process.env.RUN_DIR) return { dir: resolveRunDir(flags), flags };
  return { dir: path.join(process.cwd(), 'output'), flags };
}

async function main() {
  const { dir: outDir, flags } = resolveOutDir(process.argv.slice(2));
  const reelSpecPath = path.join(outDir, 'reel-spec.json');
  const voiceoverPath = path.join(outDir, 'voiceover.wav');
  const ambientPath = path.join(outDir, 'ambient.wav');
  const popPath = path.join(outDir, 'pop.wav');
  const timestampsPath = path.join(outDir, 'timestamps.json');

  if (!fs.existsSync(reelSpecPath)) throw new Error(`Missing ${reelSpecPath}`);
  const spec = JSON.parse(fs.readFileSync(reelSpecPath, 'utf8'));
  const beats = Array.isArray(spec.beats) ? spec.beats : [];
  if (beats.length === 0) throw new Error('reel-spec.json has no beats[]');

  const rawNarration = beats
    .map((b) => (b.narration || '').trim())
    .filter(Boolean)
    .join(' ');
  if (!rawNarration) throw new Error('No narration text found in beats[].narration');

  const ttsText = prepareTtsText(rawNarration);
  const expectedSec = devanagariCount(ttsText) / CHARS_PER_SEC;

  const requested =
    (typeof flags.voice === 'string' && flags.voice) || (process.env.VOICE_STUDIO_VOICE || '').trim() || (spec.voiceId || '').trim();
  const voiceId = (requested || 'HN').toUpperCase();

  const { wav, profileId, voiceFallbackFrom } = await synthesize(ttsText, voiceId);
  const audio = validateVoiceWav(wav, expectedSec, 'voiceover');
  atomicWriteFile(voiceoverPath, wav);

  const relAudio = path.relative(ROOT, voiceoverPath);
  const timestamps = buildTimestamps(beats, audio.durationSec, { voiceProfileId: profileId, voiceId, voiceFallbackFrom, audioFile: relAudio });
  atomicWriteJson(timestampsPath, timestamps);

  atomicWriteFile(ambientPath, buildAmbientWav());
  atomicWriteFile(popPath, buildPopWav());

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        voiceSource: `Voice Studio (${voiceId}, profile ${profileId})`,
        durationSec: audio.durationSec,
        expectedSec: Number(expectedSec.toFixed(2)),
        captionsCount: timestamps.captions.length,
        files: [voiceoverPath, ambientPath, popPath, timestampsPath].map((p) => path.relative(ROOT, p)),
      },
      null,
      2
    )
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
