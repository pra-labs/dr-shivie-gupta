#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFlags, resolveRunDir, atomicWriteFile } from './lib/common.mjs';

const LEGACY_DIR = path.join(process.cwd(), 'output');
const SPEC_PATH = path.join(LEGACY_DIR, 'reel-spec.json');
const OUT_PATH = path.join(LEGACY_DIR, 'vector-prompts.md');

export function generateVectorPrompts(specPath = SPEC_PATH, outPath = OUT_PATH) {
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const lines = [
    `# 2D Flat-Vector Scene & Google Flow Prompts — ${spec.topic || 'Reel'}`,
    '',
    '> **Style**: 2D flat-vector motion graphics, deep indigo night-sky (`#1A143B`), warm terracotta (`#E07A5F`), teal (`#2EC4B6`), golden yellow (`#FFD60A`) accents, **zero embedded text**, clean upper-middle space for Devanagari captions.',
    '',
    '## Local 2D SVG Scene Mapping',
    '',
  ];

  const beats = Array.isArray(spec.beats) ? spec.beats : [];
  beats.forEach((beat, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    const sceneType = String(beat.sceneType || 'scene');
    lines.push(`### \`scene_${num}\` (${beat.startSec}s–${beat.endSec}s · ${beat.type})`);
    lines.push(`- **Local SVG Component**: \`${sceneType}\``);
    lines.push(`- **Callout Pill**: \`${beat.calloutPill || ''}\``);
    lines.push(`- **Google Flow I2V Prompt (Optional)**:`);
    lines.push(`  > 2D flat geometric vector illustration on deep indigo #1A143B starry night background, ${sceneType.replace(/_/g, ' ')} motif in warm terracotta #E07A5F, teal #2EC4B6, and soft gold #FFD60A, subtle paper grain texture, gentle slow camera push-in and soft ambient glow flicker, clean upper-middle negative space, zero embedded text, 9:16 vertical.`);
    lines.push('');
  });

  lines.push('## Using Google Flow Clips');
  lines.push('Place any generated `.mp4` clips as `assets/flow-clips/scene_01.mp4` .. `assets/flow-clips/scene_05.mp4`. Remotion automatically uses them if present, otherwise falls back to local 2D SVG scenes.');

  atomicWriteFile(outPath, lines.join('\n'));
  return outPath;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const flags = parseFlags(process.argv.slice(2));
  const hasRunDir = Boolean(flags['out-dir'] || process.env.RUN_DIR);
  const dir = hasRunDir ? resolveRunDir(flags) : LEGACY_DIR;
  const out = generateVectorPrompts(path.join(dir, 'reel-spec.json'), path.join(dir, 'vector-prompts.md'));
  console.log(`Generated ${out}`);
}
