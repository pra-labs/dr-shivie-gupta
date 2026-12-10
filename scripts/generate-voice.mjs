import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const OUTPUT_DIR = path.join(ROOT, 'output');
const REEL_SPEC_PATH = path.join(OUTPUT_DIR, 'reel-spec.json');
const VOICEOVER_WAV = path.join(OUTPUT_DIR, 'voiceover.wav');
const AMBIENT_WAV = path.join(OUTPUT_DIR, 'ambient.wav');
const POP_WAV = path.join(OUTPUT_DIR, 'pop.wav');
const TIMESTAMPS_JSON = path.join(OUTPUT_DIR, 'timestamps.json');

/**
 * Parse a PCM WAV file header to compute exact duration in seconds.
 * Walks RIFF chunks so extra metadata chunks (e.g. FLLR, LIST) are handled safely.
 */
function getWavDurationSec(wavPath) {
  const buf = fs.readFileSync(wavPath);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`Invalid WAV file: ${wavPath}`);
  }

  let byteRate = 0;
  let dataSize = 0;
  let offset = 12;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const dataOffset = offset + 8;

    if (chunkId === 'fmt ' && dataOffset + 16 <= buf.length) {
      byteRate = buf.readUInt32LE(dataOffset + 8);
    } else if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }

    offset = dataOffset + chunkSize + (chunkSize % 2);
  }

  if (!byteRate || !dataSize) {
    throw new Error(`Could not determine WAV duration for ${wavPath}`);
  }

  return Number((dataSize / byteRate).toFixed(3));
}

/**
 * Encode a Float32Array of mono samples [-1, 1] into a 16-bit PCM WAV Buffer.
 */
function encodeWavMono16(samples, sampleRate = 22050) {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28); // ByteRate
  buf.writeUInt16LE(2, 32); // BlockAlign
  buf.writeUInt16LE(16, 34); // BitsPerSample
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buf;
}

/**
 * Synthesize a ~5s loopable soft warm low-frequency pad/drone.
 */
function generateAmbientWav(outPath, durationSec = 5, sampleRate = 22050) {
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

  fs.writeFileSync(outPath, encodeWavMono16(samples, sampleRate));
}

/**
 * Synthesize a short soft UI pop SFX (~80ms).
 */
function generatePopWav(outPath, sampleRate = 22050) {
  const durationSec = 0.08;
  const totalSamples = Math.floor(durationSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  let phase = 0;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const progress = i / totalSamples;
    const freq = 520 - 280 * progress;
    const env = Math.sin(Math.PI * Math.min(1, progress * 6)) * Math.exp(-progress * 6.5);
    phase += (2 * Math.PI * freq) / sampleRate;
    samples[i] = 0.35 * env * Math.sin(phase);
  }

  fs.writeFileSync(outPath, encodeWavMono16(samples, sampleRate));
}

const VOICE_GALLERY = {
  HN: { id: 'HN', profileId: '3b850991', name: 'Hindi Narrator', gender: 'female', age: 'middle-aged', pitch: 'low' },
  HE: { id: 'HE', name: 'Hindi Explainer', gender: 'male', age: 'young-adult', pitch: 'moderate' },
  HC: { id: 'HC', name: 'Hindi Companion', gender: 'female', age: 'young-adult', pitch: 'moderate' },
};

function parseVoiceArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--voice' && argv[i + 1]) {
      return argv[i + 1].toUpperCase();
    }
  }
  return null;
}

/**
 * Try Voice Studio API (http://127.0.0.1:3900) first; return true if it produced voiceover.wav.
 */
async function tryVoiceStudio(text, outPath, voiceId = 'HN') {
  const baseUrl = (process.env.VOICE_STUDIO_URL || 'http://127.0.0.1:3900').replace(/\/+$/, '');
  const voiceProfile = VOICE_GALLERY[voiceId] || VOICE_GALLERY.HN;
  try {
    const profilesRes = await fetch(`${baseUrl}/profiles`, { signal: AbortSignal.timeout(2500) });
    if (!profilesRes.ok) return false;
    const profiles = await profilesRes.json();
    if (!Array.isArray(profiles) || profiles.length === 0) return false;

    const needle = String(voiceId || '').toLowerCase();
    const match =
      profiles.find(
        (p) =>
          p.id.toLowerCase() === needle ||
          (p.name || '').toLowerCase() === needle ||
          (p.name || '').toLowerCase().includes(needle) ||
          (VOICE_GALLERY[voiceId] && p.id === VOICE_GALLERY[voiceId].profileId)
      ) ||
      profiles.find((p) => (p.language || '').toLowerCase().includes('hindi')) ||
      profiles[0];

    const inputHash = crypto.createHash('sha256').update(text).digest('hex').slice(0, 8);
    console.error(`[Voice Studio] voiceId=${voiceId} profile=${match.id} (${match.name}, ${match.language || 'Hindi'}) hash=${inputHash}`);

    const form = new FormData();
    form.append('text', text);
    form.append('profile_id', match.id);
    form.append('language', 'Hindi');

    const res = await fetch(`${baseUrl}/generate`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) return false;

    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const data = await res.json();
      const audioPath = data.audio_url || (data.id ? `/audio/${data.id}` : null);
      if (!audioPath) return false;
      const audioRes = await fetch(audioPath.startsWith('http') ? audioPath : `${baseUrl}${audioPath}`, {
        signal: AbortSignal.timeout(10000),
      });
      if (!audioRes.ok) return false;
      const buf = Buffer.from(await audioRes.arrayBuffer());
      if (buf.byteLength < 44) return false;
      fs.writeFileSync(outPath, buf);
      return true;
    }

    const arrayBuf = await res.arrayBuffer();
    if (arrayBuf.byteLength < 44) return false;
    fs.writeFileSync(outPath, Buffer.from(arrayBuf));
    return true;
  } catch {
    return false;
  }
}

/**
 * Fallback to macOS `say` (preferring Hindi voice `Lekha` if installed) + `afconvert`.
 */
function generateWithMacSay(text, wavOutPath) {
  let voice = null;
  try {
    const voicesOut = execFileSync('say', ['-v', '?'], { encoding: 'utf8' });
    if (/^\s*Lekha\b/im.test(voicesOut)) {
      voice = 'Lekha';
    }
  } catch {
    // Ignore and use default system voice
  }

  const sayArgs = ['-r', '155'];
  if (voice) {
    sayArgs.push('-v', voice);
  }
  sayArgs.push('-o', VOICEOVER_AIFF, text);

  execFileSync('say', sayArgs, { stdio: 'inherit' });
  execFileSync('afconvert', ['-f', 'WAVE', '-d', 'LEI16@48000', VOICEOVER_AIFF, wavOutPath], {
    stdio: 'inherit',
  });

  if (fs.existsSync(VOICEOVER_AIFF)) {
    fs.unlinkSync(VOICEOVER_AIFF);
  }

  return voice || 'default';
}

/**
 * Align captions proportionally to spoken audio duration based on narration word/char weight.
 */
function buildTimestamps(beats, durationSec) {
  const weights = beats.map((beat) => {
    const spoken = (beat.narration || beat.caption || beat.text || '').trim();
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

  return {
    durationSec,
    audioFile: 'output/voiceover.wav',
    captions,
  };
}

async function main() {
  if (!fs.existsSync(REEL_SPEC_PATH)) {
    throw new Error(`Missing ${REEL_SPEC_PATH}`);
  }

  const spec = JSON.parse(fs.readFileSync(REEL_SPEC_PATH, 'utf8'));
  const beats = Array.isArray(spec.beats) ? spec.beats : [];
  if (beats.length === 0) {
    throw new Error('reel-spec.json has no beats[]');
  }

  const rawNarration = beats
    .map((b) => (b.narration || '').trim())
    .filter(Boolean)
    .join(' ');

  if (!rawNarration) {
    throw new Error('No narration text found in beats[].narration');
  }

  const fullNarration = rawNarration
    .replace(/डॉ\.\s*/g, 'डॉक्टर ')
    .replace(/Tele-MANAS\s*14416/gi, 'टेली-मानस चौदह चार एक छह')
    .replace(/\b14416\b/g, 'चौदह चार एक छह')
    .replace(/drshiviegupta\.com/gi, 'डॉक्टर शिवी गुप्ता डॉट कॉम')
    .replace(/(?:\+91[\s-]*)?98378[\s-]*91692/g, 'नौ आठ तीन सात आठ, नौ एक छह नौ दो');

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const requestedVoice =
    parseVoiceArg(process.argv.slice(2)) ||
    (process.env.VOICE_STUDIO_VOICE || '').trim() ||
    (spec.voiceId || 'HN').trim();
  const voiceId = requestedVoice || 'HN';

  const usedVoiceStudio = await tryVoiceStudio(fullNarration, VOICEOVER_WAV, voiceId);
  if (!usedVoiceStudio) {
    const url = process.env.VOICE_STUDIO_URL || 'http://127.0.0.1:3900';
    throw new Error(
      `Voice Studio is required (macOS say fallback removed). Could not generate audio from ${url} with voice "${voiceId}". Ensure Voice Studio is running and reachable.`
    );
  }
  const voiceSource = `Voice Studio (${voiceId})`;

  const durationSec = getWavDurationSec(VOICEOVER_WAV);
  const timestamps = buildTimestamps(beats, durationSec);
  fs.writeFileSync(TIMESTAMPS_JSON, JSON.stringify(timestamps, null, 2) + '\n');

  generateAmbientWav(AMBIENT_WAV);
  generatePopWav(POP_WAV);

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        voiceSource,
        durationSec,
        captionsCount: timestamps.captions.length,
        files: [
          'output/voiceover.wav',
          'output/ambient.wav',
          'output/pop.wav',
          'output/timestamps.json',
        ],
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
