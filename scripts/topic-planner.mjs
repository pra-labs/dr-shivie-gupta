#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PILLARS, ROOT, atomicWriteJson } from './lib/common.mjs';

const QUEUE_PATH = path.join(ROOT, 'data', 'reel-topics-queue.json');
const USED_PATH = path.join(ROOT, 'data', 'used-topics.json');
const HISTORY_CAP = 50;

const norm = (s) => String(s ?? '').trim().toLowerCase();
const topicKey = (t) => norm(t?.topic);

function parseArgs(argv) {
  const args = { pillar: null, topic: null, record: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--pillar' && argv[i + 1]) args.pillar = argv[++i].toLowerCase();
    else if (argv[i] === '--topic' && argv[i + 1]) args.topic = argv[++i];
    else if (argv[i] === '--record') args.record = true;
  }
  return args;
}

function scoreTopic(item) {
  return (item.hookScore || 8) * 0.4 + (item.visualScore || 8) * 0.3 + (item.relatabilityScore || 8) * 0.3;
}

function readQueue() {
  let queue;
  try {
    queue = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
  } catch (err) {
    throw new Error(`Cannot read ${QUEUE_PATH}: ${err.message}`);
  }
  if (!queue || typeof queue.pillars !== 'object') {
    throw new Error(`${QUEUE_PATH} has no "pillars" object`);
  }
  return queue;
}

/** Corrupt state is copied aside, never silently discarded. */
function quarantine(filePath, reason) {
  const dest = `${filePath}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  fs.copyFileSync(filePath, dest);
  console.warn(`[topic-planner] ${path.basename(filePath)} unreadable (${reason}); copied to ${dest} and starting fresh.`);
}

/** Returns the full parsed used-topics object (all keys preserved) with a history array. */
function readUsed() {
  if (!fs.existsSync(USED_PATH)) return { history: [] };
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(USED_PATH, 'utf8'));
  } catch (err) {
    quarantine(USED_PATH, err.message);
    return { history: [] };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    quarantine(USED_PATH, 'not a JSON object');
    return { history: [] };
  }
  return { ...raw, history: Array.isArray(raw.history) ? raw.history : [] };
}

/** Map key -> index of its most recent occurrence in history (-1 = never). */
function lastIndexMap(history, keyFn) {
  const last = new Map();
  history.forEach((h, i) => {
    const k = keyFn(h);
    if (k) last.set(k, i);
  });
  return last;
}

function validCandidates(pillars, pillar) {
  return Array.isArray(pillars[pillar]) ? pillars[pillar].filter((t) => topicKey(t)) : [];
}

function pickPillar(history, available) {
  if (available.length === 0) throw new Error('No pillar has any topics in the queue.');
  const last = lastIndexMap(history, (h) => (typeof h?.pillar === 'string' ? h.pillar : ''));
  const recency = (p) => last.get(p) ?? -1;
  const oldest = Math.min(...available.map(recency));
  const tied = available.filter((p) => recency(p) === oldest);
  return tied[crypto.randomInt(tied.length)];
}

/** Least-recently-used first (unused = -1), then highest score. Never repeats the top scorer while others are unused/older. */
function pickTopic(candidates, history) {
  const last = lastIndexMap(history, (h) => norm(h?.topic));
  const recency = (t) => last.get(topicKey(t)) ?? -1;
  return [...candidates].sort((a, b) => recency(a) - recency(b) || scoreTopic(b) - scoreTopic(a))[0];
}

/** Pure selection: reads state, never writes. */
export function selectTopic(options = {}) {
  const queue = readQueue();
  const { history } = readUsed();
  const pillars = queue.pillars;

  let pillar = options.pillar ? String(options.pillar).toLowerCase() : null;
  let selected;

  if (options.topic) {
    const wanted = norm(options.topic);
    if (!pillar) {
      pillar = PILLARS.find((p) => validCandidates(pillars, p).some((t) => topicKey(t) === wanted)) || 'numerology';
    }
    if (!PILLARS.includes(pillar)) {
      throw new Error(`Invalid pillar "${pillar}". Must be one of: ${PILLARS.join(', ')}`);
    }
    selected = validCandidates(pillars, pillar).find((t) => topicKey(t) === wanted) || {
      topic: options.topic,
      title: options.topic,
      topPill: options.topic,
      bottomPill: pillar.toUpperCase(),
      hookScore: 9.0,
      visualScore: 9.0,
      relatabilityScore: 9.0,
    };
  } else {
    if (!pillar) {
      pillar = pickPillar(history, PILLARS.filter((p) => validCandidates(pillars, p).length > 0));
    }
    if (!PILLARS.includes(pillar)) {
      throw new Error(`Invalid pillar "${pillar}". Must be one of: ${PILLARS.join(', ')}`);
    }
    const candidates = validCandidates(pillars, pillar);
    if (candidates.length === 0) throw new Error(`No topics in queue for pillar "${pillar}".`);
    selected = pickTopic(candidates, history);
  }

  return { pillar, ...selected, selectedAt: new Date().toISOString() };
}

/** Appends a usage entry to history and atomically writes, preserving every other key. */
export function recordUsage(topicObj, extra = {}) {
  if (!topicObj || !norm(topicObj.topic) || !PILLARS.includes(topicObj.pillar)) {
    throw new Error('recordUsage needs a selectTopic() result with a valid pillar and topic.');
  }
  // Parallel render workers share this file: serialize read-modify-write with a mkdir lock.
  const lock = `${USED_PATH}.lock`;
  const deadline = Date.now() + 10_000;
  for (;;) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 30_000) fs.rmdirSync(lock); // stale lock
      } catch { /* released meanwhile */ }
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${lock}`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  try {
    const data = readUsed();
    const entry = {
      pillar: topicObj.pillar,
      topic: topicObj.topic,
      selectedAt: topicObj.selectedAt || new Date().toISOString(),
      ...extra,
    };
    const history = [...data.history, entry].slice(-HISTORY_CAP);
    atomicWriteJson(USED_PATH, { ...data, history });
    return entry;
  } finally {
    fs.rmdirSync(lock);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = parseArgs(process.argv.slice(2));
  const result = selectTopic(args);
  if (args.record) recordUsage(result);
  console.log(JSON.stringify(result, null, 2));
}
