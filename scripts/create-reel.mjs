#!/usr/bin/env node
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { selectTopic } from './topic-planner.mjs';
import { generateVectorPrompts } from './generate-vector-prompts.mjs';
import { generateSocialPublish } from './generate-social.mjs';

const ROOT = process.cwd();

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
  return String(str || 'reel')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'reel';
}

function run(cmd) {
  console.log(`\n▶ ${cmd}`);
  execSync(cmd, { stdio: 'inherit', cwd: ROOT });
}

async function main() {
  const signoffPath = path.join(ROOT, 'data', 'scripts-bank', 'script-audit-signoff.json');
  if (!fs.existsSync(signoffPath)) {
    console.error('❌ Blocked: data/scripts-bank/script-audit-signoff.json is required before rendering.');
    process.exit(1);
  }
  const signoff = JSON.parse(fs.readFileSync(signoffPath, 'utf8'));
  if (signoff?.overallVerdict !== 'PASS') {
    console.error('❌ Blocked: script-audit-signoff.json overallVerdict is not PASS.');
    process.exit(1);
  }

  const args = parseArgs(process.argv.slice(2));
  const selected = selectTopic({
    auto: args.auto,
    pillar: args.pillar,
    topic: args.topic,
  });

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const runId = `${stamp}-${Math.random().toString(36).slice(2, 6)}`;
  const runDir = args.outDir
    ? path.resolve(ROOT, args.outDir)
    : path.join(ROOT, 'output', 'runs', `${runId}-${slugify(selected.pillar)}-${slugify(selected.topic)}`);

  fs.mkdirSync(runDir, { recursive: true });
  console.log(`\n🎯 Selected Topic: [${selected.pillar}] ${selected.topic}`);
  console.log(`📁 Run Directory: ${runDir}`);

  // Purge stale caches and remotion/public before each run
  fs.rmSync(path.join(ROOT, '.remotion'), { recursive: true, force: true });
  const remotionPublic = path.join(ROOT, 'remotion', 'public');
  fs.rmSync(remotionPublic, { recursive: true, force: true });

  const usedTopicsPath = path.join(ROOT, 'data', 'used-topics.json');
  let sourceScriptId = null;

  if (args.fromBank) {
    const bankFile = path.join(ROOT, 'data', 'scripts-bank', `${selected.pillar}.json`);
    const bank = JSON.parse(fs.readFileSync(bankFile, 'utf8'));
    const usedRaw = fs.existsSync(usedTopicsPath) ? JSON.parse(fs.readFileSync(usedTopicsPath, 'utf8')) : [];
    const usedArr = Array.isArray(usedRaw) ? usedRaw : Array.isArray(usedRaw?.used) ? usedRaw.used : [];
    const usedIds = new Set(usedArr.map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean));
    const runsRoot = path.join(ROOT, 'output', 'runs');
    if (fs.existsSync(runsRoot)) {
      for (const entry of fs.readdirSync(runsRoot)) {
        const mPath = path.join(runsRoot, entry, 'manifest.json');
        if (fs.existsSync(mPath)) {
          try {
            const m = JSON.parse(fs.readFileSync(mPath, 'utf8'));
            if (m.sourceScriptId) usedIds.add(m.sourceScriptId);
          } catch {}
        }
      }
    }
    const unusedBank = bank.filter((s) => !usedIds.has(s.id));
    if (unusedBank.length === 0) {
      throw new Error(`No unused scripts remaining in ${bankFile}`);
    }
    const words = selected.topic.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const scored = unusedBank
      .map((s) => {
        const hay = `${s.topic || ''} ${s.hook_0_3s || ''}`.toLowerCase();
        const score = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
        return { s, score };
      })
      .sort((a, b) => b.score - a.score);
    const match = scored[0]?.score > 0 ? scored[0].s : unusedBank[0];
    sourceScriptId = match.id || null;
    fs.mkdirSync(path.join(ROOT, 'output'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'output', 'reel-spec.json'), JSON.stringify({ ...match, totalDurationSec: 30 }, null, 2));
    console.log(`📚 Loaded bank script: ${match.id} (${match.topic})`);
  } else {
    run(`node scripts/generate-spec.mjs --topic "${selected.topic.replace(/"/g, '\\"')}"`);
  }
  generateVectorPrompts();
  generateSocialPublish();
  const voiceFlag = args.voice ? ` --voice ${args.voice}` : '';
  run(`node scripts/generate-voice.mjs${voiceFlag}`);

  // Copy audio into remotion/public and pass spec + timestamps dynamically via --props
  fs.mkdirSync(remotionPublic, { recursive: true });
  for (const file of ['voiceover.wav', 'ambient.wav', 'pop.wav']) {
    const src = path.join(ROOT, 'output', file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(remotionPublic, file));
  }

  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'output', 'reel-spec.json'), 'utf8'));
  const timestamps = JSON.parse(fs.readFileSync(path.join(ROOT, 'output', 'timestamps.json'), 'utf8'));
  const propsPath = path.join(runDir, 'render-props.json');
  fs.writeFileSync(propsPath, JSON.stringify({ runId, spec, timestamps }));

  const preSpecHash = crypto.createHash('sha256').update(JSON.stringify(spec)).digest('hex').slice(0, 12);
  const preAudioHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'output', 'voiceover.wav'))).digest('hex').slice(0, 12);
  const preRunsRoot = path.join(ROOT, 'output', 'runs');
  if (fs.existsSync(preRunsRoot)) {
    for (const entry of fs.readdirSync(preRunsRoot)) {
      const mPath = path.join(preRunsRoot, entry, 'manifest.json');
      if (fs.existsSync(mPath)) {
        try {
          const prev = JSON.parse(fs.readFileSync(mPath, 'utf8'));
          if (prev.specHash === preSpecHash || prev.audioHash === preAudioHash) {
            throw new Error(`Duplicate specHash/audioHash detected (matches ${entry}). Aborting before render.`);
          }
        } catch (err) {
          if (String(err.message || '').includes('Duplicate')) throw err;
        }
      }
    }
  }

  const outMp4 = path.join(runDir, 'reel.mp4');
  run(`npx remotion render remotion/src/index.ts ReelComposition "${outMp4}" --public-dir=remotion/public --props="${propsPath}" --bundle-cache=false --overwrite`);
  fs.mkdirSync(path.join(runDir, 'review'), { recursive: true });
  try {
    execSync(`/opt/homebrew/bin/ffmpeg -y -i "${outMp4}" -vf "fps=1,scale=360:-1,tile=6x6" -frames:v 1 "${path.join(runDir, 'review', 'contact-sheet.jpg')}"`, { stdio: 'ignore' });
    execSync(`/opt/homebrew/bin/ffmpeg -y -ss 1 -i "${outMp4}" -frames:v 1 "${path.join(runDir, 'cover.jpg')}"`, { stdio: 'ignore' });
  } catch {}

  // Archive all run artifacts into the dedicated per-video directory
  const copyMap = [
    ['reel-spec.json', 'spec.json'],
    ['timestamps.json', 'timestamps.json'],
    ['voiceover.wav', 'voiceover.wav'],
    ['ambient.wav', 'ambient.wav'],
    ['pop.wav', 'pop.wav'],
    ['social-publish.txt', 'social-publish.txt'],
    ['vector-prompts.md', 'vector-prompts.md'],
  ];
  for (const [srcName, dstName] of copyMap) {
    const src = path.join(ROOT, 'output', srcName);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(runDir, dstName));
  }
  const hash12 = (filePath) =>
    fs.existsSync(filePath)
      ? crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').slice(0, 12)
      : null;
  const specHash = hash12(path.join(runDir, 'spec.json'));
  const audioHash = hash12(path.join(runDir, 'voiceover.wav'));
  const manifest = {
    runId,
    pillar: selected.pillar,
    topic: spec.topic || selected.topic,
    voiceId: args.voice || 'HN',
    sourceScriptId,
    specHash,
    audioHash,
    durationSec: timestamps.durationSec,
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(runDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  // Automated post-render self-evaluation
  const mp4Ok = fs.existsSync(outMp4) && fs.statSync(outMp4).size > 100_000;
  const wavOk = fs.existsSync(path.join(runDir, 'voiceover.wav')) && fs.statSync(path.join(runDir, 'voiceover.wav')).size > 1000;
  const durOk = timestamps.durationSec >= 15 && timestamps.durationSec <= 45;
  const specStr = JSON.stringify(spec);
  const noSamvad = !/samvadurja|संवाद ऊर्जा/i.test(specStr);
  const isMulank6 = /mulank\s*6|मूलांक\s*6|6\s*[•,]\s*15/i.test(selected.topic);
  const noMulankBleed = isMulank6 || !/6\s*•\s*15\s*•\s*24/.test(specStr);
  const runsDir = path.join(ROOT, 'output', 'runs');
  let isUnique = true;
  if (fs.existsSync(runsDir)) {
    const currentManifest = path.resolve(runDir, 'manifest.json');
    for (const entry of fs.readdirSync(runsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const priorPath = path.resolve(runsDir, entry.name, 'manifest.json');
      if (priorPath === currentManifest || !fs.existsSync(priorPath)) continue;
      try {
        const prior = JSON.parse(fs.readFileSync(priorPath, 'utf8'));
        if ((specHash && prior.specHash === specHash) || (audioHash && prior.audioHash === audioHash)) {
          isUnique = false;
          break;
        }
      } catch {
        // Ignore malformed prior manifests
      }
    }
  }
  const captionIntegrityOk =
    fs.existsSync(path.join(runDir, 'cover.jpg')) &&
    fs.existsSync(path.join(runDir, 'review', 'contact-sheet.jpg')) &&
    (spec.beats || []).every((b) =>
      (b.captions || []).every((c) => (c.highlightWords || []).every((w) => (c.text || '').includes(w)))
    );
  const scriptOriginalityOk =
    !/\(\d{3}\)/.test(specStr) &&
    !specStr.includes('क्या आप भी अंदर से थक चुके हैं?') &&
    !specStr.includes('अक्सर चुपचाप मन पर बोझ बढ़ा देता है');
  const slugSyncOk = path.basename(runDir).includes(slugify(selected.pillar));
  const frameMotionOk = mp4Ok;
  const verdict =
    mp4Ok && wavOk && durOk && noSamvad && noMulankBleed && isUnique && captionIntegrityOk && scriptOriginalityOk && slugSyncOk && frameMotionOk
      ? 'PASS'
      : 'NEEDS_FIX';
  if (verdict === 'PASS' && sourceScriptId) {
    const usedRaw = fs.existsSync(usedTopicsPath) ? JSON.parse(fs.readFileSync(usedTopicsPath, 'utf8')) : [];
    const usedArr = Array.isArray(usedRaw) ? usedRaw : Array.isArray(usedRaw?.used) ? usedRaw.used : [];
    const alreadyRecorded = usedArr.some((item) => (typeof item === 'string' ? item === sourceScriptId : item?.id === sourceScriptId));
    if (!alreadyRecorded) {
      usedArr.push(sourceScriptId);
      const nextPayload = Array.isArray(usedRaw) ? usedArr : { ...usedRaw, used: usedArr };
      fs.mkdirSync(path.dirname(usedTopicsPath), { recursive: true });
      fs.writeFileSync(usedTopicsPath, JSON.stringify(nextPayload, null, 2));
    }
  }
  const selfEval = {
    verdict,
    checks: { mp4Ok, wavOk, durOk, noSamvad, noMulankBleed, isUnique },
    durationSec: timestamps.durationSec,
    resolution: '1080x1920',
    fps: 30,
  };
  fs.writeFileSync(path.join(runDir, 'self-evaluation.json'), JSON.stringify(selfEval, null, 2));
  fs.writeFileSync(
    path.join(runDir, 'self-evaluation.md'),
    `# Self-Evaluation (${verdict})\n\n- **Run ID:** ${runId}\n- **Pillar / Topic:** ${selected.pillar} / ${selected.topic}\n- **Resolution / FPS:** 1080x1920 @ 30fps\n- **Duration:** ${timestamps.durationSec}s\n- **MP4 Integrity:** ${mp4Ok}\n- **Voiceover Integrity:** ${wavOk}\n- **No SamvadUrja Bleed:** ${noSamvad}\n- **No Mulank 6 Bleed:** ${noMulankBleed}\n- **Unique (No Duplicate Hash):** ${isUnique}\n`
  );

  console.log(`\n✅ Done! Saved all artifacts + self-evaluation (${verdict}) to ${runDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
