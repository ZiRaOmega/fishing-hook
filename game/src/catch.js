// Landing a fish, logging it in the day's catch ledger, and tracking the daily weight quota.
import { QUOTA } from './config.js';
import { addText, say } from './lake.js';

/** Record a landed catch in the ledger, check records and quota, and enter the 'catch' presentation. */
export function recordCatch(g, entry) {
  const prevBest = g.ledger.reduce((m, c) => (c.species === entry.species && c.weightKg > m ? c.weightKg : m), 0);
  const record = {
    ...entry,
    hour: g.hour,
    spot: g.cast ? g.cast.x : 540,
    sold: false,
    isBest: entry.weightKg > prevBest,
  };
  g.ledger.push(record);
  g.catchKg = Math.round((g.catchKg + record.weightKg) * 100) / 100;
  g.stats.caught += 1;
  g.lastCatch = record;
  g.catchTimer = 3.2;
  g.mode = 'catch';
  g.fight = null;
  g.cast = null;

  if (!g.quotaPaid && g.catchKg >= QUOTA.kg) {
    g.quotaPaid = true;
    g.coins += QUOTA.bonus;
    g.dayEarned += QUOTA.bonus;
    addText(g, `QUOTA MET +${QUOTA.bonus}c`, 320, 210, '#ffe484');
    say(g, `Landed ${record.name} (${record.weightKg.toFixed(2)} kg) \u2014 daily quota bonus +${QUOTA.bonus}c!`, 'good', 3.4);
  } else {
    say(g, `Landed ${record.name} \u2014 ${record.weightKg.toFixed(2)} kg, ${record.lenCm} cm (+${record.value}c at market).`, 'good', 3.0);
  }
  return record;
}

/** Hold the catch card up until the player dismisses it or the timer runs out. */
export function updateCatch(g, input, dt) {
  g.catchTimer -= dt;
  if (input.pressed('action') || input.pressed('cancel') || g.catchTimer <= 0) {
    g.mode = 'idle';
  }
}

/** Unsold catch currently sitting in the boat's keepnet. */
export function unsoldCatches(g) {
  return g.ledger.filter((c) => !c.sold);
}

/** Total coin value of unsold fish in the keepnet. */
export function unsoldValue(g) {
  return unsoldCatches(g).reduce((sum, c) => sum + c.value, 0);
}

/** Best single catch of the day by weight, or null if none landed yet. */
export function bestOfDay(g) {
  let best = null;
  for (const c of g.ledger) {
    if (!best || c.weightKg > best.weightKg) best = c;
  }
  return best;
}

/** Total value of everything landed today (already sold + still in the keepnet + quota bonus). */
export function dayWorth(g) {
  const fishTotal = g.ledger.reduce((sum, c) => sum + c.value, 0);
  return fishTotal + (g.quotaPaid ? QUOTA.bonus : 0);
}
