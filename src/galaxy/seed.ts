/** Hash a string into a 32-bit unsigned integer. */
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Mulberry32 — fast seeded PRNG returning [0, 1). */
export function createRng(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): string {
  const adjectives = [
    'amber',
    'cobalt',
    'ember',
    'frost',
    'ivory',
    'lunar',
    'nova',
    'solar',
    'velvet',
    'zenith',
  ];
  const nouns = [
    'arm',
    'cluster',
    'drift',
    'halo',
    'nebula',
    'orbit',
    'rift',
    'spiral',
    'veil',
    'wake',
  ];
  const a = adjectives[Math.floor(Math.random() * adjectives.length)]!;
  const n = nouns[Math.floor(Math.random() * nouns.length)]!;
  const num = Math.floor(Math.random() * 90) + 10;
  return `${a}-${n}-${num}`;
}
