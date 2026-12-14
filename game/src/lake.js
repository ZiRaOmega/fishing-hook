// The lake: a cross-section of a drowned valley. Its spots by distance, the bed under them, what
// stands or grows in it, and what happens on the surface: rings, spray, drifting notices.
import { WATER } from './config.js';
import { range } from './random.js';

export const SPOTS = [
  { id: 'log', name: 'Fallen Alder', x0: 0, x1: 285, labelX: 184 },
  { id: 'mill', name: 'Mill Timbers', x0: 285, x1: 455, labelX: 372 },
  { id: 'weeds', name: 'The Weedbed', x0: 455, x1: 660, labelX: 558 },
  { id: 'dropoff', name: 'The Drop-off', x0: 660, x1: 820, labelX: 740 },
  { id: 'steeple', name: 'Sunken Steeple', x0: 820, x1: 960, labelX: 890 },
  { id: 'snags', name: 'Snag Trees', x0: 960, x1: 1110, labelX: 1035 },
  { id: 'bank', name: 'Far Bank', x0: 1110, x1: 1280, labelX: 1200 },
];

/** The bed's profile: shore to shore, left to right, in screen y. */
export const BED = [
  [0, 236],
  [28, 286],
  [66, 396],
  [124, 474],
  [208, 486],
  [285, 482],
  [372, 478],
  [455, 454],
  [560, 444],
  [660, 446],
  [740, 594],
  [820, 648],
  [960, 664],
  [1110, 650],
  [1180, 520],
  [1232, 304],
  [1280, 246],
];

/** Submerged structures across the drowned valley: fallen alder, old mill timbers, church steeple, and snags. */
export const FALLEN_ALDER = { rootX: 46, rootY: 318, tipX: 258, tipY: 468 };
export const MILL_TIMBERS = { x0: 300, x1: 444, wheelX: 398, wheelY: 442, wheelR: 34 };
export const STEEPLE = { x: 892, half: 34, spire: 196, belfry: 234, wall: 272, bed: 660 };
export const SNAGS = [{ x: 990, top: 170 }, { x: 1046, top: 124 }, { x: 1100, top: 188 }];

export function bedY(x) {
  const at = Math.max(0, Math.min(1280, x));
  for (let i = 1; i < BED.length; i++) {
    if (at <= BED[i][0]) {
      const [xa, ya] = BED[i - 1];
      const [xb, yb] = BED[i];
      const t = (at - xa) / (xb - xa);
      return ya + (yb - ya) * t * t * (3 - 2 * t);
    }
  }
  return BED[BED.length - 1][1];
}

export const depthAt = (x) => (bedY(x) - WATER.surfaceY) / WATER.pxPerMetre;
export const spotAt = (x) => SPOTS.find((spot) => x < spot.x1) ?? SPOTS[SPOTS.length - 1];
export const spotById = (id) => SPOTS.find((spot) => spot.id === id);

/** Everything the lake holds that is scattered once and then only moves: weeds, pads, stones, motes. */
export function buildLake(rng) {
  const stalks = [];
  const pads = [];
  const stones = [];
  const motes = [];
  const bubbles = [];
  const glints = [];
  for (let x = 462; x < 656; x += range(rng, 6, 11)) {
    stalks.push({ x, base: bedY(x), h: range(rng, 34, 96), w: range(rng, 3, 6), phase: rng() * 6.28, tone: rng() });
  }
  for (let i = 0; i < 15; i++) pads.push({ x: range(rng, 466, 650), r: range(rng, 9, 17), tone: rng(), phase: rng() * 6.28 });
  for (let i = 0; i < 52; i++) {
    const x = range(rng, 24, 1260);
    stones.push({ x, y: bedY(x) + range(rng, 0, 10), rx: range(rng, 3, 11), ry: range(rng, 2, 5), tone: rng() });
  }
  for (let i = 0; i < 84; i++) motes.push({ x: rng() * 1280, y: range(rng, 312, 680), r: range(rng, 0.6, 1.8), phase: rng() * 6.28, speed: range(rng, 2, 7) });
  for (let i = 0; i < 6; i++) bubbles.push({ x: range(rng, 300, 640), phase: rng() * 6.28, period: range(rng, 3, 6) });
  for (let i = 0; i < 76; i++) glints.push({ x: range(rng, 120, 860), y: range(rng, 0, 9), phase: rng() * 6.28, len: range(rng, 3, 12) });
  return { stalks, pads, stones, motes, bubbles, glints };
}

export function addRing(g, x, size = 1) {
  g.rings.push({ x, r: 6, v: 38 + 30 * size, life: 1, decay: 0.55 / (0.6 + size * 0.5) });
}

export function addSplash(g, x, y, power = 1, count = 10) {
  for (let i = 0; i < count; i++) {
    g.drops.push({ x: x + range(g.rng, -9, 9), y, vx: range(g.rng, -80, 110) * power, vy: range(g.rng, -270, -90) * power, r: range(g.rng, 1.2, 3.2) });
  }
  g.foam.push({ x, y, life: 1, power });
}

export function addText(g, text, x, y, colour) {
  g.texts.push({ text, x, y, colour, life: 1.7 });
}

/** The ribbon over the water: what just happened, in the player's words. */
export function say(g, text, kind = 'info', seconds = 2.8) {
  g.msg = { text, kind, t: seconds };
}

export function updateLake(g, dt) {
  for (let i = g.rings.length - 1; i >= 0; i--) {
    const r = g.rings[i];
    r.r += r.v * dt;
    r.v *= 1 - 0.6 * dt;
    r.life -= r.decay * dt;
    if (r.life <= 0) g.rings.splice(i, 1);
  }
  for (let i = g.drops.length - 1; i >= 0; i--) {
    const d = g.drops[i];
    d.vy += 560 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.y > WATER.surfaceY + 6) g.drops.splice(i, 1);
  }
  for (let i = g.foam.length - 1; i >= 0; i--) {
    g.foam[i].life -= dt * 1.5;
    if (g.foam[i].life <= 0) g.foam.splice(i, 1);
  }
  for (let i = g.texts.length - 1; i >= 0; i--) {
    const t = g.texts[i];
    t.y -= 26 * dt;
    t.life -= dt;
    if (t.life <= 0) g.texts.splice(i, 1);
  }
}
