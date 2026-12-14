// The fish: what swims here, where and when it feeds, what it looks like, how a bite happens,
// and live state summaries for the ON THE LAKE panel.
import { BAITS, FISH_SCALE, HOOKS, SPOT_RULES, WATER } from './config.js';
import { range, weighted } from './random.js';
import { addRing, bedY, say, spotAt, spotById } from './lake.js';

const define = (id, name, habits, art) => ({ id, name, ...habits, art });

export const SPECIES = [
  define('perch', 'Perch', { spots: { log: 4, weeds: 2, dropoff: 1 }, depth: [1.0, 3.0], hours: [[6, 10.5], [16, 19.5]], len: [16, 38], k: 0.0000128, price: 16, hook: 0, power: 0.42, stamina: 3.5, run: 60 },
    { depth: 0.31, handle: 0.45, peak: 0.04, ped: 0.16, tail: 'fork', tailH: 0.5, dorsal: 'spiny', back: '#5f7d3c', belly: '#d2dba6', fin: '#e4622a', pattern: 'bars', ink: '#27401f', bars: 7, eye: '#f0b03a' }),
  define('roach', 'Roach', { spots: { mill: 3, log: 3, weeds: 2 }, depth: [0.9, 2.7], hours: [[5.5, 9.8], [17, 20.5]], len: [16, 35], k: 0.000016, price: 12, hook: 0, power: 0.3, stamina: 2.5, run: 50 },
    { depth: 0.36, handle: 0.5, peak: -0.02, ped: 0.14, tail: 'fork', tailH: 0.52, dorsal: 'mid', back: '#6f86a0', belly: '#eef2f4', fin: '#d0504a', pattern: 'none', ink: '#3a4658', eye: '#c8322a' }),
  define('bleak', 'Bleak', { spots: { mill: 3, weeds: 1 }, depth: [0.8, 1.9], hours: [[6, 20]], len: [9, 14], k: 0.000012, price: 0, hook: 0, power: 0.2, stamina: 1, run: 40 },
    { depth: 0.2, handle: 0.5, peak: 0, ped: 0.12, tail: 'fork', tailH: 0.5, dorsal: 'mid', back: '#7f8fa0', belly: '#eef3f6', fin: '#c8d0d6', pattern: 'none', ink: '#5a6674', eye: '#dfe6ea' }),
  define('bream', 'Bream', { spots: { dropoff: 3, mill: 2, steeple: 2 }, depth: [2.4, 5.6], hours: [[9, 16.5]], len: [30, 65], k: 0.0000156, price: 18, hook: 1, power: 0.5, stamina: 8, run: 70, sulker: true },
    { depth: 0.46, handle: 0.55, peak: -0.04, ped: 0.12, tail: 'fork', tailH: 0.46, dorsal: 'mid', back: '#6d6a58', belly: '#e6e2cc', fin: '#5a5f58', pattern: 'sheen', ink: '#3a3a30', eye: '#d8c8a0' }),
  define('tench', 'Tench', { spots: { weeds: 3, mill: 2, dropoff: 2 }, depth: [1.4, 2.8], hours: [[5, 9.6], [17, 20.5]], len: [30, 60], k: 0.0000154, price: 24, hook: 1, power: 0.62, stamina: 9, run: 80, sulker: true },
    { depth: 0.27, handle: 0.5, peak: 0, ped: 0.15, tail: 'round', tailH: 0.4, dorsal: 'mid', back: '#4f6a34', belly: '#a9b87a', fin: '#5a6e3a', pattern: 'none', ink: '#33471f', eye: '#d0302a' }),
  define('pike', 'Pike', { spots: { snags: 3, weeds: 2, dropoff: 2 }, depth: [1.2, 3.6], hours: [[5.5, 8.5], [17, 20.5]], len: [45, 110], k: 0.0000088, price: 26, hook: 2, power: 0.95, stamina: 16, run: 130, leaper: true, teeth: true },
    { depth: 0.18, handle: 0.62, peak: -0.04, ped: 0.12, tail: 'fork', tailH: 0.46, dorsal: 'back', back: '#4f6434', belly: '#d6d7a0', fin: '#8a8c4a', pattern: 'spots', ink: '#dfe08a', bars: 16, eye: '#e8d070' }),
  define('zander', 'Zander', { spots: { dropoff: 3, steeple: 2 }, depth: [3.0, 6.2], hours: [[5, 7.5], [17.2, 21]], len: [42, 90], k: 0.0000093, price: 30, hook: 2, power: 0.85, stamina: 13, run: 120, leaper: true, teeth: true },
    { depth: 0.21, handle: 0.55, peak: -0.02, ped: 0.12, tail: 'fork', tailH: 0.5, dorsal: 'double', back: '#6a7570', belly: '#dfe3dc', fin: '#8d9890', pattern: 'stripes', ink: '#2f3633', bars: 7, eye: '#f4f6f0' }),
  define('eel', 'Eel', { spots: { steeple: 3, dropoff: 1 }, depth: [4.2, 6.8], hours: [[17.5, 21], [5, 6.5]], len: [52, 120], k: 0.0000016, price: 36, hook: 1, power: 0.55, stamina: 14, run: 70, sulker: true },
    { depth: 0.095, handle: 0.5, peak: 0.1, ped: 0.09, tail: 'none', tailH: 0.3, dorsal: 'long', back: '#3b3a2a', belly: '#b9b48a', fin: '#3b3a2a', pattern: 'none', ink: '#2a2920', eye: '#a08a50' }),
  define('carp', 'Carp', { spots: { steeple: 3, dropoff: 2 }, depth: [2.5, 5.8], hours: [[10.5, 16.5]], len: [35, 95], k: 0.0000148, price: 24, hook: 2, power: 0.9, stamina: 18, run: 110, leaper: true, sulker: true },
    { depth: 0.37, handle: 0.5, peak: -0.02, ped: 0.14, tail: 'fork', tailH: 0.5, dorsal: 'longmid', back: '#7a6a34', belly: '#e6c877', fin: '#d08a30', pattern: 'scales', ink: '#4a3f1e', eye: '#c88a2a', whiskers: 2 }),
  define('bellkeeper', 'Bellkeeper', { spots: { steeple: 3 }, depth: [5.5, 6.9], hours: [[18.5, 20.5]], len: [120, 170], k: 0.0000104, price: 40, hook: 3, power: 1, stamina: 30, run: 100, sulker: true },
    { depth: 0.165, handle: 0.58, peak: 0.08, ped: 0.1, tail: 'round', tailH: 0.38, dorsal: 'none', back: '#4a5450', belly: '#b8bcb0', fin: '#4a5450', pattern: 'mottle', ink: '#2a302d', eye: '#8a9a3a', whiskers: 4 }),
];
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

/** How much a species is feeding at `hour`: 1 inside a window, easing out over the hour either side. */
export function activity(species, hour) {
  let best = 0;
  for (const [from, to] of species.hours) {
    const d = hour < from ? (hour - from + 0.9) / 0.9 : hour > to ? (to + 0.9 - hour) / 0.9 : 1;
    best = Math.max(best, Math.max(0, Math.min(1, d)));
  }
  return best;
}

export const onTheFeed = (g) => SPECIES.filter((s) => s.price > 0 && activity(s, g.hour) >= 0.5).map((s) => s.name);
export const fishLength = (entry) => ((entry.lenCm / 100) * WATER.pxPerMetre * FISH_SCALE);

/** A fish of species `id`: its length (cm), its weight from the species' condition factor, and its price. */
export function rollCatch(id, rng, lenCm = null, hookSize = 3) {
  const s = SPECIES_BY_ID[id];
  const [min, max] = s.len;
  const len = lenCm ?? Math.round(min + (max - min) * Math.pow(rng(), 1.7) * (0.55 + 0.15 * hookSize));
  const weightKg = Math.round(s.k * len * len * len * range(rng, 0.88, 1.12) * 100) / 100;
  const value = Math.max(1, Math.round(weightKg * s.price * (0.85 + (0.3 * (len - min)) / (max - min))));
  return { species: id, name: s.name, lenCm: len, weightKg, value };
}

function classifyBehavior(sp, x, y, spotId, shoal) {
  if (shoal) return 'shoaling';
  const nearBed = bedY(x) - y < 44;
  if (sp.id === 'eel' || sp.id === 'bellkeeper') return 'lurking';
  if (sp.sulker && nearBed) return 'rooting';
  if (sp.teeth) return 'stalking';
  if (spotId === 'log' || spotId === 'mill') return 'holding';
  return 'cruising';
}

/** The fish swimming in the lake this hour: each active species holds its real preferred spots and depths. */
export function stockLake(g) {
  const list = [];
  for (const s of SPECIES) {
    const act = s.price > 0 ? activity(s, g.hour) : 1;
    if (act < 0.4) continue;
    const ids = Object.entries(s.spots)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => id);
    const count = s.price === 0 ? 18 : 1 + (act > 0.65 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const spot = spotById(ids[i % ids.length]);
      const minX = Math.max(96, spot.x0 + 30);
      const maxX = Math.max(minX + 12, spot.x1 - 30);
      const x = range(g.rng, minX, maxX);
      const band = s.price === 0 ? [0.8, 1.8] : s.depth;
      const y = Math.min(bedY(x) - 14, WATER.surfaceY + range(g.rng, band[0], band[1]) * WATER.pxPerMetre);
      const shoal = s.price === 0;
      const behavior = classifyBehavior(s, x, y, spot.id, shoal);
      list.push({
        entry: rollCatch(s.id, g.rng, null, 1),
        x,
        y,
        dir: g.rng() < 0.5 ? 1 : -1,
        tilt: 0,
        speed: shoal ? 32 : range(g.rng, 9, 22),
        phase: g.rng() * 6.28,
        clock: range(g.rng, 1.2, 5),
        tx: x,
        ty: y,
        spot,
        shoal,
        behavior,
        ox: range(g.rng, -62, 62),
        oy: range(g.rng, -16, 16),
      });
    }
  }
  g.fishes = list;
}

export function driftFish(g, dt) {
  // Silver bleak shoal patrols right over the old Mill Timbers (x ~ 372, 1.3-1.8 m)
  const cx = 372 + Math.sin(g.t * 0.35) * 34;
  const cy = 376 + Math.sin(g.t * 0.6) * 12;
  for (const f of g.fishes) {
    f.phase += dt * (3 + f.speed * 0.15);
    if (f.shoal) {
      f.x = cx + f.ox + Math.sin(f.phase * 0.6) * 14;
      f.y = Math.min(bedY(f.x) - 14, cy + f.oy + Math.sin(f.phase * 0.9 + 1) * 5);
      f.dir = Math.cos(f.phase * 0.6) >= 0 ? 1 : -1;
      f.behavior = 'shoaling';
      continue;
    }
    f.clock -= dt;
    if (f.clock <= 0) {
      f.clock = range(g.rng, 3, 8);
      const minX = Math.max(96, f.spot.x0 + 26);
      const maxX = Math.max(minX + 10, f.spot.x1 - 26);
      f.tx = Math.max(minX, Math.min(maxX, f.x + range(g.rng, -110, 110)));
      const s = SPECIES_BY_ID[f.entry.species];
      f.ty = Math.min(bedY(f.tx) - 14, WATER.surfaceY + range(g.rng, s.depth[0], s.depth[1]) * WATER.pxPerMetre);
      f.behavior = classifyBehavior(s, f.tx, f.ty, f.spot.id, false);
    }
    const dx = f.tx - f.x;
    const dy = f.ty - f.y;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      const v = Math.min(f.speed, d);
      f.x += (dx / d) * v * dt;
      f.y += (dy / d) * v * dt;
      if (Math.abs(dx) > 2) f.dir = dx > 0 ? 1 : -1;
    }
    f.tilt = d > 1 ? Math.atan2(-dy, Math.abs(dx)) * 0.5 : 0;
  }
}

/**
 * Live ON THE LAKE report built straight from simulation state (g.fight, g.bite, g.fishes).
 * One line per active species, hooked or biting fish first.
 */
export function describeLakeActivity(g) {
  const rows = [];
  const seen = new Set();

  // 1. Hooked fish on the line always comes first
  if (g.mode === 'fight' && g.fight) {
    const f = g.fight;
    const stam10 = Math.max(1, Math.min(10, Math.round((f.stamina / f.maxStamina) * 10)));
    const verb =
      f.state === 'leap' ? 'breaching on your line'
        : f.state === 'run' ? 'running against the drag'
          : f.state === 'sulk' ? 'holding deep on your line'
            : 'tiring toward the skiff';
    rows.push({
      species: f.entry.species,
      name: f.entry.name.toUpperCase(),
      detail: `${verb} \u00b7 stamina ${stam10} of 10`,
      highlight: 'hooked',
    });
    seen.add(f.entry.species);
  } else if (g.mode === 'wait' && g.bite && g.bite.fish) {
    // 2. Fish actively approaching, nibbling, or taking the bait at the cast spot
    const bf = g.bite.fish;
    const spot = spotAt(g.cast ? g.cast.x : bf.x);
    const prep = spot.id === 'weeds' ? 'in' : spot.id === 'mill' ? 'over' : 'at';
    const dep = g.cast ? g.cast.depth : Math.max(0.5, (bf.y - WATER.surfaceY) / WATER.pxPerMetre);
    const verb =
      g.bite.phase === 'take' ? 'taking your bait'
        : g.bite.phase === 'nibble' ? 'mouthing your bait'
          : 'closing on your bait';
    rows.push({
      species: bf.entry.species,
      name: bf.entry.name.toUpperCase(),
      detail: `${verb} ${prep} ${spot.name.toLowerCase()} \u00b7 ${dep.toFixed(1)} m`,
      highlight: 'bite',
    });
    seen.add(bf.entry.species);
  }

  // 3. Every other active species currently swimming in g.fishes (one line per species)
  for (const f of g.fishes) {
    if (seen.has(f.entry.species)) continue;
    seen.add(f.entry.species);
    const spot = spotAt(f.x);
    const prep = spot.id === 'weeds' ? 'in' : spot.id === 'mill' ? 'over' : 'at';
    const dep = Math.max(0.5, (f.y - WATER.surfaceY) / WATER.pxPerMetre);
    const depText = dep >= 1 ? `${Math.round(dep * 10) / 10} m` : `${dep.toFixed(1)} m`;
    rows.push({
      species: f.entry.species,
      name: f.entry.name.toUpperCase(),
      detail: `${f.behavior} ${prep} ${spot.name.toLowerCase()} \u00b7 ${depText}`,
      highlight: null,
    });
  }
  return rows;
}

/** Which fish takes the bait: the spot, the hour, the bait, the hook and the depth all have a say. */
export function chooseBiter(g) {
  const spot = spotAt(g.cast.x);
  const bait = BAITS[g.gear.bait];
  const hook = HOOKS[g.gear.hook];
  const depth = g.cast.depth;
  // Drop-off rule (config.js SPOT_RULES.dropoff): +25% strike weight on the drop-off shelf
  const spotBoost = spot.id === 'dropoff' ? 1 + SPOT_RULES.dropoff.biteBonus : 1;
  const candidates = [];
  for (const s of SPECIES) {
    const draw = bait.draw[s.id] ?? 0;
    const act = activity(s, g.hour);
    if (!(s.spots[spot.id] > 0) || draw <= 0 || act <= 0.02 || hook.size < s.hook) continue;
    const [low, high] = s.depth;
    const fit = depth >= low && depth <= high ? 1 : Math.abs(depth - (low + high) / 2) < (high - low) / 2 + 0.8 ? 0.45 : 0.12;
    candidates.push({ s, w: s.spots[spot.id] * act * draw * fit * spotBoost });
  }
  const chosen = weighted(g.rng, candidates, (c) => c.w);
  return chosen ? rollCatch(chosen.s.id, g.rng, null, hook.size) : null;
}

/** Fix the next bite: `force` (a species, a length, a delay) overrides the water's own choice. */
export function planBite(g, force = null) {
  const pick = force ?? chooseBiter(g);
  g.force = null;
  if (!pick) {
    g.bite = { phase: 'none', timer: 6 + range(g.rng, 0, 6), catch: null, fish: null };
    return;
  }
  const s = SPECIES_BY_ID[pick.species];
  const spot = spotAt(g.cast.x);
  // Drop-off rule (config.js SPOT_RULES.dropoff): +25% bite eagerness on the drop-off shelf
  const dropBoost = spot.id === 'dropoff' ? 1 + SPOT_RULES.dropoff.biteBonus : 1;
  const eager = (0.35 + 0.65 * activity(s, g.hour) * ((BAITS[g.gear.bait].draw[s.id] ?? 1) / 3)) * dropBoost;
  g.bite = { phase: 'wait', timer: pick.delay ?? (2.5 + 5 * g.rng()) / eager, catch: pick, fish: null, nibbles: 1 + Math.floor(g.rng() * 3), clock: 0, window: 0, lunge: 0, outcome: null };
}

function enterBiter(g, hx, hy) {
  const b = g.bite;
  const spot = spotAt(g.cast.x);
  const dir = g.rng() < 0.5 ? 1 : -1;
  const x = dir === 1 ? Math.max(spot.x0 + 24, hx - 240) : Math.min(spot.x1 - 24, hx + 240);
  b.fish = { entry: b.catch, x, y: Math.min(hy + range(g.rng, -8, 30), bedY(x) - 10), dir, len: fishLength(b.catch), phase: 0 };
  b.phase = 'approach';
}

/** The bait in the water: a fish moves in, mouths the bait, takes it, and the strike window opens. */
export function updateBite(g, input, dt) {
  const b = g.bite;
  const c = g.cast;
  if (!b) return;
  const hx = c.x + 5;
  const hy = WATER.surfaceY + c.depth * WATER.pxPerMetre;
  const strike = input.pressed('action');
  if (b.lunge > 0) b.lunge = Math.max(0, b.lunge - dt * 5);
  if (strike && (b.phase === 'approach' || b.phase === 'nibble')) {
    say(g, 'Too soon. It dropped the bait and bolted.', 'bad');
    g.events.push('miss');
    planBite(g);
    return;
  }
  if (b.phase === 'none' || b.phase === 'wait') {
    b.timer -= dt;
    if (b.timer <= 0) {
      if (b.phase === 'none') planBite(g);
      else enterBiter(g, hx, hy);
    }
  } else if (b.phase === 'approach') {
    const f = b.fish;
    const gx = hx - f.dir * f.len * 0.72;
    const dx = gx - f.x;
    const dy = hy + 2 - f.y;
    const d = Math.hypot(dx, dy);
    const v = Math.min(d * 2.2, 95);
    if (d > 0.5) {
      f.x += (dx / d) * v * dt;
      f.y += (dy / d) * v * dt;
    }
    f.phase += dt * 9;
    if (d < 4) {
      b.phase = 'nibble';
      b.clock = 0.55;
    }
  } else if (b.phase === 'nibble') {
    b.clock -= dt;
    if (b.clock <= 0) {
      b.nibbles -= 1;
      b.lunge = 1;
      c.dip = Math.max(c.dip, 0.45);
      addRing(g, c.x, 0.45);
      g.events.push('nib');
      if (b.nibbles <= 0) {
        b.phase = 'take';
        b.window = 1.25;
        c.dip = 2.3;
        addRing(g, c.x, 1.5);
        say(g, 'STRIKE!', 'bite', 1.2);
        g.events.push('bite');
      } else {
        b.clock = range(g.rng, 0.7, 1.2);
      }
    }
  } else if (b.phase === 'take') {
    b.window -= dt;
    c.dip = 2.3;
    if (strike) {
      b.phase = 'hooked';
      return;
    }
    if (b.window <= 0) {
      say(g, 'Too slow. It spat the hook.', 'bad');
      g.stats.escaped += 1;
      b.outcome = 'escaped';
    }
  }
}
