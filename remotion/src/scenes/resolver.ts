import type { LayoutGrammar, Pillar, SceneRecipe, SceneType } from './types';
import { SCENE_PRESETS } from './presets';

export interface ResolveBeatRecipeInput {
  sceneType: SceneType;
  pillar: Pillar;
  topic: string;
  beatIndex: number;
  runId: string;
  usedPresetIds?: Set<string> | string[];
  usedLayouts?: Set<LayoutGrammar> | LayoutGrammar[];
  /** Layout of the immediately preceding beat; never repeated. Defaults to last of usedLayouts. */
  prevLayout?: LayoutGrammar;
  /** Run-level seed (see hashString(runId + topic + narrations)); mixed into the pick. */
  seed?: number;
}

// Spec sceneType names (beat types + legacy scene names) -> preset sceneTypes they may draw from.
const SCENE_TYPE_HINTS: Record<string, string[]> = {
  hook: ['hook'],
  story: ['story', 'reframe'],
  examples: ['explain', 'action', 'contrast'],
  cta: ['cta'],
  night_mountains: ['hook', 'story'],
  heart_halves: ['contrast'],
  umbrella_rain: ['story', 'reframe'],
  silhouette_talk: ['story', 'explain'],
  calendar_cta: ['cta'],
  comment_cta: ['cta'],
  reiki_lotus: ['reframe', 'action'],
  tarot_lantern: ['hook', 'reframe'],
  mythology_waves: ['story'],
  astrology_orbit: ['explain'],
  editorial_typography: ['hook', 'explain'],
  split_contrast: ['contrast'],
  step_reveal: ['action'],
};

function sceneMatches(presetType: string | undefined, sceneType: string): boolean {
  const hints = SCENE_TYPE_HINTS[sceneType] ?? [sceneType];
  return !!presetType && hints.includes(presetType);
}

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function toSet<T>(value?: Set<T> | T[]): Set<T> {
  if (!value) return new Set<T>();
  return value instanceof Set ? value : new Set<T>(value);
}

function scoreTopicMatch(recipe: SceneRecipe, topicTokens: string[]): number {
  if (topicTokens.length === 0) return 0;
  const haystack = `${recipe.name} ${recipe.tags.join(' ')}`.toLowerCase();
  let score = 0;
  for (const token of topicTokens) {
    if (token.length >= 3 && haystack.includes(token)) {
      score += 1;
    }
  }
  return score;
}

export function resolveBeatRecipe({
  sceneType,
  pillar,
  topic,
  beatIndex,
  runId,
  usedPresetIds,
  usedLayouts,
  prevLayout,
  seed: runSeed = 0,
}: ResolveBeatRecipeInput): SceneRecipe {
  const usedIds = toSet(usedPresetIds);
  const lastUsed = Array.isArray(usedLayouts)
    ? usedLayouts[usedLayouts.length - 1]
    : usedLayouts
      ? Array.from(usedLayouts).pop()
      : undefined;
  const previous = prevLayout ?? lastUsed;
  const isCta = sceneMatches('cta', sceneType);
  // Never repeat the previous beat's layout (soft: relaxed only if nothing else exists).
  const distinct = (p: SceneRecipe) => !previous || p.layout !== previous;
  const sceneOk = (p: SceneRecipe) => sceneMatches(p.sceneType, sceneType);

  // End-card presets are CTA-only; keep them out of non-CTA beats.
  const typed = SCENE_PRESETS.filter((p) => isCta || p.layout !== 'brand-endcard');
  const available = typed.filter((p) => !usedIds.has(p.id));
  const poolBase = available.length > 0 ? available : typed;

  const tiers: Array<(p: SceneRecipe) => boolean> = [
    (p) => p.pillar === pillar && sceneOk(p) && distinct(p),
    (p) => p.pillar === pillar && distinct(p),
    (p) => sceneOk(p) && distinct(p),
    (p) => distinct(p),
    (p) => p.pillar === pillar && sceneOk(p),
    (p) => p.pillar === pillar,
    () => true,
  ];

  let candidates: SceneRecipe[] = poolBase;
  for (const predicate of tiers) {
    const matched = poolBase.filter(predicate);
    if (matched.length > 0) {
      candidates = matched;
      break;
    }
  }

  const topicTokens = topic
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

  const scored = candidates.map((recipe) => ({
    recipe,
    score: scoreTopicMatch(recipe, topicTokens),
  }));
  const maxScore = Math.max(...scored.map((s) => s.score));
  const topCandidates = scored.filter((s) => s.score === maxScore).map((s) => s.recipe);

  const seed = hashString(`${runSeed}:${runId}:${beatIndex}:${pillar}:${sceneType}:${topic}`);
  return topCandidates[seed % topCandidates.length];
}
