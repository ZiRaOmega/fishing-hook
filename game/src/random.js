// One seeded generator (mulberry32) and the rolls every module makes with it: nothing in the game
// calls Math.random, so a seed replays a day, a fight or a staged frame exactly.
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng, min, max) => min + rng() * (max - min);
export const chance = (rng, p) => rng() < p;

/** One of `items`, each with its chance in proportion to weightOf(item); null when none has any. */
export function weighted(rng, items, weightOf) {
  let total = 0;
  for (const item of items) total += weightOf(item);
  if (total <= 0) return null;
  let roll = rng() * total;
  for (const item of items) {
    roll -= weightOf(item);
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

/** A stable 32-bit hash of a short text, to scatter detail (spots on a fish, stars) without a generator. */
export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
