// Casting and waiting: power sweeps smoothly, the float flies on a clean arc, lands with rings,
// and holds at the chosen depth. Snag Trees can hang the hook on the way in.
import { CAST, ROD, RODS, WATER } from './config.js';
import { clamp, lerp } from './random.js';
import { addRing, addSplash, bedY, depthAt, say, spotAt } from './lake.js';
import { planBite, updateBite } from './fish.js';

/** The rod tip in screen coordinates, given its current pose and bend (0..1.4). */
export function rodTip(poseName, bend = 0) {
  const pose = ROD.poses[poseName] ?? ROD.poses.sit;
  const rad = (pose.angle * Math.PI) / 180;
  const tipX = pose.x + Math.cos(rad) * ROD.length;
  const tipY = pose.y + Math.sin(rad) * ROD.length;
  const flex = clamp(bend, 0, 1.5);
  return {
    buttX: pose.x,
    buttY: pose.y,
    x: tipX + flex * 22,
    y: tipY + flex * 96,
    ctrlX: lerp(pose.x, tipX, 0.58) + flex * 8,
    ctrlY: lerp(pose.y, tipY, 0.58) + flex * 24,
  };
}

/** Distance the float lands at for a given power (0..1) and equipped rod. */
export function castTargetX(g, power) {
  const rod = RODS[g.gear.rod];
  const reach = CAST.minDist + (CAST.maxDist * rod.reach - CAST.minDist) * clamp(power, 0, 1);
  return clamp(ROD.poses.cast.x + 150 + reach, 260, 1140);
}

/** Launch the float from the rod tip to `targetX`. */
export function launchCast(g, power) {
  const tip = rodTip('cast', 0.22);
  const targetX = castTargetX(g, power);
  const flight = 0.52 + 0.36 * clamp(power, 0, 1);
  const vx = (targetX - tip.x) / flight;
  const vy = (WATER.surfaceY - tip.y - 0.5 * CAST.gravity * flight * flight) / flight;
  g.cast = {
    x: tip.x,
    y: tip.y,
    vx,
    vy,
    targetX,
    power: clamp(power, 0, 1),
    depth: clamp(g.wantDepth, 0.5, Math.max(0.6, depthAt(targetX) - 0.45)),
    dip: 0,
    age: 0,
    bob: 0,
    snagged: false,
  };
  g.mode = 'fly';
  g.events.push('cast');
}

/** Adjust target depth within the lake's safe range; clamped again to the spot on landing. */
export function adjustDepth(g, delta) {
  const maxD = g.mode === 'wait' ? Math.max(0.6, depthAt(g.cast.x) - 0.45) : 6.8;
  g.wantDepth = clamp(Math.round((g.wantDepth + delta) * 10) / 10, 0.5, maxD);
  if (g.mode === 'wait' && g.cast) g.cast.depth = clamp(g.wantDepth, 0.5, maxD);
}

/** Advance charging, flight, or waiting for a bite; returns 'hooked' if the player struck cleanly. */
export function updateCast(g, input, dt) {
  if (input.pressed('depthUp')) adjustDepth(g, -0.5);
  if (input.pressed('depthDown')) adjustDepth(g, 0.5);

  if (g.mode === 'idle') {
    if (input.pressed('action')) {
      g.mode = 'charge';
      g.charge = 0;
      g.chargeDir = 1;
    }
    return null;
  }

  if (g.mode === 'charge') {
    g.charge += g.chargeDir * dt * 0.92;
    if (g.charge >= 1) {
      g.charge = 1;
      g.chargeDir = -1;
    } else if (g.charge <= 0.06) {
      g.charge = 0.06;
      g.chargeDir = 1;
    }
    if (!input.down('action')) {
      launchCast(g, g.charge);
    }
    return null;
  }

  if (g.mode === 'fly') {
    const c = g.cast;
    c.vy += CAST.gravity * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.y >= WATER.surfaceY && c.vy > 0) {
      c.y = WATER.surfaceY;
      c.vx = 0;
      c.vy = 0;
      c.depth = clamp(g.wantDepth, 0.5, Math.max(0.6, depthAt(c.x) - 0.45));
      g.wantDepth = c.depth;
      addRing(g, c.x, 1.0);
      addSplash(g, c.x, WATER.surfaceY, 0.45, 7);
      const spot = spotAt(c.x);
      say(g, `${spot.name} \u2014 ${c.depth.toFixed(1)} m`, 'info', 2.4);
      g.mode = 'wait';
      planBite(g, g.force);
      g.events.push('plop');
    }
    return null;
  }

  if (g.mode === 'wait') {
    const c = g.cast;
    c.age += dt;
    c.bob = Math.sin(g.t * 3.1 + c.x * 0.02) * 1.4;
    c.dip = Math.max(0, c.dip - dt * 2.4);
    if (input.pressed('cancel')) {
      if (c.x >= CAST.snagFrom && g.rng() < CAST.snagOdds) {
        say(g, 'Snagged on drowned timber \u2014 line cleared.', 'bad', 2.4);
      } else {
        say(g, 'Reeled in.', 'info', 1.4);
      }
      g.mode = 'idle';
      g.cast = null;
      g.bite = null;
      return null;
    }
    updateBite(g, input, dt);
    if (g.bite && g.bite.phase === 'hooked') return 'hooked';
    if (g.bite && g.bite.outcome === 'escaped') {
      g.mode = 'idle';
      g.cast = null;
      g.bite = null;
    }
  }
  return null;
}

/** Current hook position in water during wait mode. */
export function hookPosition(g) {
  if (!g.cast) return null;
  const x = g.cast.x + 5;
  const y = Math.min(bedY(x) - 6, WATER.surfaceY + g.cast.depth * WATER.pxPerMetre);
  return { x, y };
}
