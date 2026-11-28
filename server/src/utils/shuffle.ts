/**
 * Deterministic seeded PRNG and Fisher-Yates shuffle utilities for per-attempt
 * question and option randomization.
 */

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seedInt: number): () => number {
  let a = seedInt >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Deterministically shuffles a shallow copy of `items` using `seed`.
 */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const result = [...items];
  const rng = mulberry32(hashSeed(seed));
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Returns a permutation array `perm` of length `optionCount` where
 * `perm[shuffledIdx] = canonicalIdx`.
 */
export function getOptionPermutation(optionCount: number, seed: string): number[] {
  const indices = Array.from({ length: optionCount }, (_, i) => i);
  return seededShuffle(indices, seed);
}

/**
 * Maps option indices selected in the shuffled UI back to canonical indices for DB storage.
 */
export function mapShuffledToCanonical(selected: number[], perm: number[]): number[] {
  return selected
    .map((idx) => (idx >= 0 && idx < perm.length ? perm[idx] : idx))
    .filter((idx) => typeof idx === 'number');
}

/**
 * Maps canonical option indices stored in DB to shuffled UI indices for display.
 */
export function mapCanonicalToShuffled(selected: number[], perm: number[]): number[] {
  return selected
    .map((canonicalIdx) => {
      const shuffledIdx = perm.indexOf(canonicalIdx);
      return shuffledIdx !== -1 ? shuffledIdx : canonicalIdx;
    })
    .filter((idx) => typeof idx === 'number');
}
