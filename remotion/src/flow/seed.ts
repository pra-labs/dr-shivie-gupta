/** Deterministic hashing and PRNG helpers for the FlowReel style (no Math.random). */

export const hashSeed = (input: string): number => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
};

/** Uniform value in [0, 1) derived from a seed and a salt. */
export const seededUnit = (seed: number, salt: number): number => {
  let t = (seed + Math.imul(salt + 1, 0x9e3779b9)) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const seededRange = (seed: number, salt: number, min: number, max: number): number =>
  min + (max - min) * seededUnit(seed, salt);
