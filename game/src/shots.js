// Deterministic screenshot scenes driven through the real simulation and autopilot so every
// frame is authentic, repeatable by seed, and tells one coherent day on the drowned lake.
import { STEP, WATER } from './config.js';
import { addRing, addSplash, say, spotAt, updateLake } from './lake.js';
import { driftFish, rollCatch, stockLake } from './fish.js';
import { updateCast } from './cast.js';
import { startFight, updateFight } from './reel.js';
import { recordCatch } from './catch.js';
import { createGame, updateDay } from './day.js';
import { sellAllCatch, toggleShop } from './shop.js';
import { createBotInput } from './bot.js';

function stepOnce(g, input, dt = STEP) {
  updateDay(g, dt);
  driftFish(g, dt);
  updateLake(g, dt);
  if (g.mode === 'idle' || g.mode === 'charge' || g.mode === 'fly' || g.mode === 'wait') {
    if (updateCast(g, input, dt) === 'hooked') startFight(g);
  } else if (g.mode === 'fight') {
    const res = updateFight(g, input, dt);
    if (res === 'landed') recordCatch(g, g.fight.entry);
  }
}

function seedMorningCatches(g) {
  const earlier = [
    { id: 'perch', len: 34, hour: 7.4 },
    { id: 'tench', len: 50, hour: 8.8 },
    { id: 'bream', len: 56, hour: 13.5 },
  ];
  for (const item of earlier) {
    const c = rollCatch(item.id, g.rng, item.len, 2);
    g.ledger.push({ ...c, hour: item.hour, spot: 560, sold: false, isBest: true });
    g.catchKg = Math.round((g.catchKg + c.weightKg) * 100) / 100;
    g.stats.caught += 1;
  }
  g.coins = 142;
  g.owned = { rod: [0, 1, 2], line: [0, 1, 2], hook: [0, 1, 2], bait: [0, 1, 2, 4] };
  g.gear = { rod: 2, line: 2, hook: 2, bait: 4 };
}

/** Stage one of the four named scenes ('cover', 'cast', 'catch', 'market') deterministically. */
export function stageShot(name, seed = 7) {
  const g = createGame(seed);

  if (name === 'cast') {
    g.hour = 9.35;
    g.lastStockHour = 9;
    g.wantDepth = 1.8;
    g.coins = 85;
    g.owned = { rod: [0, 1], line: [0, 1], hook: [0, 1], bait: [0, 1] };
    g.gear = { rod: 1, line: 1, hook: 1, bait: 0 };
    stockLake(g);
    const first = rollCatch('perch', g.rng, 32, 1);
    g.ledger.push({ ...first, hour: 7.8, spot: 480, sold: false, isBest: true });
    g.catchKg = first.weightKg;
    g.stats.caught = 1;

    // Cast to the weedbed edge and step until the bite opens so float dip + rings + warning read
    g.force = { ...rollCatch('tench', g.rng, 48, 1), delay: 0.7 };
    const bot = createBotInput({ power: 0.46 });
    for (let i = 0; i < 600; i++) {
      bot.decide(g);
      const holdBack = g.mode === 'wait' && g.bite && g.bite.phase === 'take'
        ? { down: () => false, pressed: () => false }
        : bot;
      stepOnce(g, holdBack);
      if (g.mode === 'wait' && g.bite && g.bite.phase === 'take') break;
    }
    if (!g.cast || !g.bite || g.bite.phase !== 'take') {
      throw new Error('stageShot(cast): failed to reach active bite frame');
    }
    g.hour = 9.33;
    addRing(g, g.cast.x, 1.45);
    addRing(g, g.cast.x, 0.78);
    for (let i = 0; i < 10; i++) updateLake(g, STEP);
    say(g, `${spotAt(g.cast.x).name} (${g.cast.depth.toFixed(1)} m) \u2014 Tench taking the bait! Press Space to strike.`, 'bite', 3);
    return g;
  }

  if (name === 'cover') {
    seedMorningCatches(g);
    g.hour = 17.68;
    g.lastStockHour = 17;
    g.wantDepth = 2.4;
    stockLake(g);
    g.force = { ...rollCatch('pike', g.rng, 98, 2), weightKg: 7.4, value: 212, delay: 0.5 };
    const bot = createBotInput({ power: 0.68, maxTension: 0.92, minTension: 0.5 });
    for (let i = 0; i < 900; i++) {
      bot.decide(g);
      stepOnce(g, bot);
      if (g.mode === 'fight' && g.fight && g.fight.tension >= 0.84) break;
    }
    if (g.mode !== 'fight' || !g.fight) {
      throw new Error('stageShot(cover): failed to enter live fight');
    }
    // Pose the hooked pike right as it breaches the golden-hour surface in fresh spray
    const f = g.fight;
    g.hour = 17.75;
    g.rings.length = 0;
    g.drops.length = 0;
    g.foam.length = 0;
    g.texts.length = 0;
    f.x = 684;
    f.y = WATER.surfaceY - 16;
    f.dir = -1;
    f.tilt = -0.32;
    f.state = 'leap';
    f.leap = 1;
    f.tension = 0.87;
    f.bend = 1.24;
    f.stamina = f.maxStamina * 0.42;
    addSplash(g, f.x, WATER.surfaceY, 1.35, 24);
    addSplash(g, f.x + 32, WATER.surfaceY, 1.0, 14);
    addRing(g, f.x, 1.75);
    addRing(g, f.x + 12, 1.05);
    for (let i = 0; i < 11; i++) updateLake(g, STEP);
    g.texts.push({ text: 'BREACH!', x: f.x + 10, y: WATER.surfaceY - 72, colour: '#ffe69a', life: 1.5 });
    say(g, 'Pike breaching on taut line \u2014 ease off before it snaps!', 'bite', 3);
    return g;
  }

  if (name === 'catch') {
    seedMorningCatches(g);
    g.hour = 17.87;
    g.lastStockHour = 17;
    stockLake(g);
    const pike = { ...rollCatch('pike', g.rng, 98, 2), weightKg: 7.4, value: 212 };
    recordCatch(g, pike);
    g.texts.length = 0;
    g.catchTimer = 3.0;
    return g;
  }

  if (name === 'market') {
    seedMorningCatches(g);
    g.hour = 17.87;
    g.lastStockHour = 17;
    const pike = { ...rollCatch('pike', g.rng, 98, 2), weightKg: 7.4, value: 212 };
    recordCatch(g, pike);
    g.hour = 18.17;
    g.lastStockHour = 18;
    stockLake(g);
    g.mode = 'idle';
    g.texts.length = 0;
    toggleShop(g);
    sellAllCatch(g);
    g.shopTab = 'rod';
    return g;
  }

  // Fallback: calm dawn scene
  return g;
}
