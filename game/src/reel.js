// Fighting a hooked fish: line tension rises when reeling against a run and drops when left slack.
// Too tight snaps the line; too loose throws the hook; thin lines take extra shelf drag over The Drop-off.
import { CAST, HOOKS, LINES, RODS, SPOT_RULES, WATER } from './config.js';
import { clamp, range } from './random.js';
import { addRing, addSplash, addText, bedY, say, spotAt } from './lake.js';
import { SPECIES_BY_ID, fishLength } from './fish.js';

/** Start a fight from the hooked bite; returns the live fight state. */
export function startFight(g) {
  const entry = g.bite.catch;
  const sp = SPECIES_BY_ID[entry.species];
  const hx = g.cast.x;
  const hy = Math.min(bedY(hx) - 18, WATER.surfaceY + g.cast.depth * WATER.pxPerMetre);
  const hook = HOOKS[g.gear.hook];
  const line = LINES[g.gear.line];
  if (sp.teeth && !line.trace && g.rng() < 0.28) {
    say(g, `${sp.name} teeth sheared the ${line.name}! Buy a wire trace.`, 'bad', 3.4);
    g.stats.snapped += 1;
    g.events.push('snap');
    g.mode = 'idle';
    g.cast = null;
    g.bite = null;
    return null;
  }
  if (entry.weightKg > hook.maxKg * 1.35) {
    say(g, `Too heavy for ${hook.name} \u2014 hook straightened!`, 'bad', 3.2);
    g.stats.escaped += 1;
    g.events.push('miss');
    g.mode = 'idle';
    g.cast = null;
    g.bite = null;
    return null;
  }
  g.fight = {
    entry,
    x: hx,
    y: hy,
    vx: 0,
    vy: 0,
    dir: 1,
    tilt: 0,
    len: fishLength(entry),
    state: 'run',
    stateTime: range(g.rng, 1.1, 1.9),
    stamina: sp.stamina * (0.85 + 0.08 * Math.sqrt(entry.weightKg)),
    maxStamina: sp.stamina * (0.85 + 0.08 * Math.sqrt(entry.weightKg)),
    tension: 0.42,
    slackTime: 0,
    overTime: 0,
    bend: 0.55,
    leap: 0,
    leapY: 0,
    leapVy: 0,
    splashCd: 0,
    phase: 0,
    distStart: Math.max(120, hx - 220),
  };
  g.mode = 'fight';
  g.bite = null;
  addSplash(g, hx, WATER.surfaceY, 0.7, 9);
  addRing(g, hx, 1.3);
  say(g, `${entry.name} hooked! Hold to reel, ease off on runs.`, 'bite', 2.6);
  g.events.push('hook');
  return g.fight;
}

function chooseFishMove(g, f, sp) {
  const tired = f.stamina / f.maxStamina;
  if (tired < 0.16) {
    f.state = 'tire';
    f.stateTime = range(g.rng, 1.6, 2.4);
    return;
  }
  const r = g.rng();
  if (sp.leaper && f.y < WATER.surfaceY + 125 && r < 0.32 && f.leap <= 0) {
    f.state = 'leap';
    f.stateTime = 0.95;
    f.leap = 1;
    f.leapY = WATER.surfaceY - 8;
    f.leapVy = -265;
    addSplash(g, f.x, WATER.surfaceY, 1.15, 16);
    addRing(g, f.x, 1.7);
    addText(g, 'BREACH!', f.x, WATER.surfaceY - 46, '#ffe69a');
    g.events.push('splash');
  } else if (r < 0.54) {
    f.state = 'run';
    f.stateTime = range(g.rng, 1.0, 2.1);
  } else if (sp.sulker && r < 0.78) {
    f.state = 'sulk';
    f.stateTime = range(g.rng, 1.1, 1.9);
  } else {
    f.state = 'tire';
    f.stateTime = range(g.rng, 1.1, 1.8);
  }
}

/** Step an active fight; returns 'landed', 'snapped', 'slack', or null while fighting. */
export function updateFight(g, input, dt) {
  const f = g.fight;
  if (!f) return null;
  const sp = SPECIES_BY_ID[f.entry.species];
  const rod = RODS[g.gear.rod];
  const line = LINES[g.gear.line];
  const reeling = input.down('action');

  f.stateTime -= dt;
  f.splashCd = Math.max(0, f.splashCd - dt);
  if (f.stateTime <= 0 && f.leap <= 0) chooseFishMove(g, f, sp);

  const tired = clamp(f.stamina / f.maxStamina, 0, 1);
  const strength = sp.power * (0.42 + 0.58 * tired);

  // Horizontal and vertical pull from fish behaviour
  let fishPullX = 0;
  let fishPullY = 0;
  if (f.state === 'run') {
    fishPullX = sp.run * (0.65 + 0.55 * tired);
    fishPullY = Math.sin(g.t * 4.2) * 32;
    f.stamina = Math.max(0, f.stamina - dt * (1.25 + (reeling ? 0.85 : 0.25)));
    f.dir = 1;
  } else if (f.state === 'sulk') {
    fishPullX = sp.run * 0.28;
    fishPullY = 48;
    f.stamina = Math.max(0, f.stamina - dt * (reeling ? 0.95 : 0.15));
    f.dir = 1;
  } else if (f.state === 'leap') {
    fishPullX = sp.run * 0.25;
    f.stamina = Math.max(0, f.stamina - dt * 1.4);
    f.dir = -1;
  } else {
    fishPullX = sp.run * 0.12;
    fishPullY = -18;
    f.stamina = Math.max(0, f.stamina - dt * (reeling ? 1.5 : 0.4));
    f.dir = -1;
  }

  // Reeling pulls fish toward the boat (x ~ 225, y ~ surface + 18)
  const boatX = 228;
  const boatY = WATER.surfaceY + 20;
  const reelSpeed = reeling ? 118 * rod.reel : 0;
  const liftSpeed = reeling ? 54 * rod.lift : 0;
  const netX = fishPullX - reelSpeed;
  const targetY = clamp(f.y + (fishPullY - liftSpeed) * dt, WATER.surfaceY + 12, bedY(f.x) - 18);

  if (f.leap > 0) {
    f.leapVy += 610 * dt;
    f.leapY += f.leapVy * dt;
    f.x = clamp(f.x + (netX * 0.45) * dt, boatX, 1170);
    f.y = f.leapY;
    f.tilt = clamp(-f.leapVy / 280, -0.75, 0.75);
    if (f.leapY >= WATER.surfaceY + 6 && f.leapVy > 0) {
      f.leap = 0;
      f.y = WATER.surfaceY + 16;
      addSplash(g, f.x, WATER.surfaceY, 0.9, 12);
      addRing(g, f.x, 1.4);
      f.state = 'tire';
      f.stateTime = 1.25;
    }
  } else {
    f.x = clamp(f.x + netX * dt, boatX, 1170);
    f.y = targetY;
    f.tilt = clamp((boatY - f.y) * 0.002 + (reeling ? -0.14 : 0.08), -0.5, 0.5);
    if (f.y < WATER.surfaceY + 34 && f.splashCd <= 0 && (f.state === 'run' || reeling)) {
      addSplash(g, f.x, WATER.surfaceY, 0.55, 6);
      addRing(g, f.x, 0.85);
      f.splashCd = 0.35;
    }
  }

  // Tension dynamics: high during reel+run, falls when idle.
  // Drop-off rule (config.js SPOT_RULES.dropoff): thin lines (<12 lb) suffer +18% shelf drag over The Drop-off.
  const resist = (f.state === 'run' ? 1.12 : f.state === 'sulk' ? 0.78 : f.state === 'leap' ? 0.95 : 0.36) * strength;
  const lineFactor = 1.16 - 0.34 * line.strength;
  const onDropoff = spotAt(f.x).id === 'dropoff';
  const shelfDrag = onDropoff && line.strength <= SPOT_RULES.dropoff.thinLineMax ? 1 + SPOT_RULES.dropoff.thinLinePenalty : 1;
  if (reeling) {
    const rise = (0.38 + resist * 0.74) * lineFactor * shelfDrag;
    f.tension = clamp(f.tension + rise * dt, 0, 1.05);
  } else {
    const fall = f.state === 'run' ? 0.34 : 0.52;
    f.tension = clamp(f.tension - fall * dt, 0, 1);
  }
  f.bend = clamp(0.18 + f.tension * 1.15, 0.15, 1.38);
  f.phase += dt * (f.state === 'run' ? 18 : 10);

  // Snap or slack loss checks
  if (f.tension >= 0.99) {
    f.overTime += dt;
    if (f.overTime >= 0.38) {
      say(g, `Line snapped! ${f.entry.name} broke free.`, 'bad', 3.0);
      g.stats.snapped += 1;
      g.events.push('snap');
      g.mode = 'idle';
      g.fight = null;
      g.cast = null;
      return 'snapped';
    }
  } else {
    f.overTime = Math.max(0, f.overTime - dt * 1.6);
  }

  if (f.tension <= 0.07) {
    f.slackTime += dt;
    if (f.slackTime >= 1.35) {
      say(g, `Line went slack \u2014 ${f.entry.name} threw the hook.`, 'bad', 2.8);
      g.stats.escaped += 1;
      g.events.push('miss');
      g.mode = 'idle';
      g.fight = null;
      g.cast = null;
      return 'slack';
    }
  } else {
    f.slackTime = Math.max(0, f.slackTime - dt * 1.4);
  }

  // Landed once brought close to the boat and near the surface
  if (f.x <= boatX + CAST.landAt && f.y <= WATER.surfaceY + 135 && f.leap <= 0) {
    addSplash(g, f.x, WATER.surfaceY, 0.85, 14);
    addRing(g, f.x, 1.35);
    g.events.push('land');
    return 'landed';
  }
  return null;
}
