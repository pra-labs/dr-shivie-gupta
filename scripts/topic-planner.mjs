#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const QUEUE_PATH = path.join(ROOT, 'data', 'reel-topics-queue.json');
const USED_PATH = path.join(ROOT, 'data', 'used-topics.json');

const PILLARS = ['numerology', 'reiki', 'tarot', 'astrology', 'mythology', 'counselling'];

function parseArgs(argv) {
  const args = { auto: false, pillar: null, topic: null, record: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--auto') args.auto = true;
    else if (argv[i] === '--pillar' && argv[i + 1]) args.pillar = argv[++i].toLowerCase();
    else if (argv[i] === '--topic' && argv[i + 1]) args.topic = argv[++i];
    else if (argv[i] === '--no-record') args.record = false;
  }
  return args;
}

function loadJson(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch {
    // ignore parse errors
  }
  return fallback;
}

function scoreTopic(item) {
  return (item.hookScore || 8) * 0.4 + (item.visualScore || 8) * 0.3 + (item.relatabilityScore || 8) * 0.3;
}

export function selectTopic(options = {}) {
  const queue = loadJson(QUEUE_PATH, { pillars: {} });
  const usedData = loadJson(USED_PATH, { history: [] });
  const usedTopics = new Set((usedData.history || []).map((h) => h.topic.toLowerCase()));

  let chosenPillar = options.pillar;
  if (options.topic && !chosenPillar) {
    // Infer pillar if topic matches queue, otherwise default to numerology
    for (const p of PILLARS) {
      const match = (queue.pillars[p] || []).find(
        (t) => t.topic.toLowerCase() === options.topic.toLowerCase()
      );
      if (match) {
        chosenPillar = p;
        break;
      }
    }
    chosenPillar = chosenPillar || 'numerology';
  }

  if (!chosenPillar) {
    // Rotate across pillars evenly based on least recently used pillar
    const counts = Object.fromEntries(PILLARS.map((p) => [p, 0]));
    for (const h of usedData.history || []) {
      if (counts[h.pillar] !== undefined) counts[h.pillar]++;
    }
    chosenPillar = [...PILLARS].sort((a, b) => counts[a] - counts[b])[0];
  }

  if (!PILLARS.includes(chosenPillar)) {
    throw new Error(`Invalid pillar "${chosenPillar}". Must be one of: ${PILLARS.join(', ')}`);
  }

  let selected;
  if (options.topic) {
    const existing = (queue.pillars[chosenPillar] || []).find(
      (t) => t.topic.toLowerCase() === options.topic.toLowerCase()
    );
    selected = existing || {
      topic: options.topic,
      title: options.topic,
      topPill: options.topic,
      bottomPill: chosenPillar.toUpperCase(),
      hookScore: 9.0,
      visualScore: 9.0,
      relatabilityScore: 9.0,
    };
  } else {
    const candidates = queue.pillars[chosenPillar] || [];
    const unused = candidates.filter((c) => !usedTopics.has(c.topic.toLowerCase()));
    const pool = unused.length > 0 ? unused : candidates;
    selected = [...pool].sort((a, b) => scoreTopic(b) - scoreTopic(a))[0];
  }

  const result = {
    pillar: chosenPillar,
    ...selected,
    selectedAt: new Date().toISOString(),
  };

  if (options.record !== false) {
    const nextHistory = [...(usedData.history || []), { pillar: chosenPillar, topic: result.topic, selectedAt: result.selectedAt }].slice(-50);
    fs.mkdirSync(path.dirname(USED_PATH), { recursive: true });
    fs.writeFileSync(USED_PATH, JSON.stringify({ history: nextHistory }, null, 2));
  }

  return result;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs(process.argv.slice(2));
  const result = selectTopic(args);
  console.log(JSON.stringify(result, null, 2));
}
