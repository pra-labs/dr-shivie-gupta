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
}

function hashString(input: string): number {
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
}: ResolveBeatRecipeInput): SceneRecipe {
  const usedIds = toSet(usedPresetIds);
  const usedLayoutSet = toSet(usedLayouts);
  const needDistinctLayout = usedLayoutSet.size < 3;

  const available = SCENE_PRESETS.filter((p) => !usedIds.has(p.id));
  const poolBase = available.length > 0 ? available : SCENE_PRESETS;

  const tiers: Array<(p: SceneRecipe) => boolean> = [
    (p) => p.pillar === pillar && p.sceneType === sceneType && (!needDistinctLayout || !usedLayoutSet.has(p.layout)),
    (p) => p.pillar === pillar && (!needDistinctLayout || !usedLayoutSet.has(p.layout)),
    (p) => p.sceneType === sceneType && (!needDistinctLayout || !usedLayoutSet.has(p.layout)),
    (p) => !needDistinctLayout || !usedLayoutSet.has(p.layout),
    (p) => p.pillar === pillar && p.sceneType === sceneType,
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
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  const scored = candidates.map((recipe) => ({
    recipe,
    score: scoreTopicMatch(recipe, topicTokens),
  }));
  const maxScore = Math.max(...scored.map((s) => s.score));
  const topCandidates = scored.filter((s) => s.score === maxScore).map((s) => s.recipe);

  const seed = hashString(`${runId}:${beatIndex}:${pillar}:${sceneType}:${topic}`);
  return topCandidates[seed % topCandidates.length];
}
