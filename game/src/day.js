// Day cycle, clock, sky phase, and the single factory that builds a fresh game state.
import { DAY, QUOTA } from './config.js';
import { createRandom } from './random.js';
import { buildLake, say } from './lake.js';
import { stockLake } from './fish.js';

/** Build a clean day on the drowned lake, deterministic for `seed`. */
export function createGame(seed = 7) {
  const rng = createRandom(seed);
  const g = {
    seed,
    rng,
    t: 0,
    day: 1,
    hour: DAY.start,
    lastStockHour: Math.floor(DAY.start),
    mode: 'idle', // idle | charge | fly | wait | fight | catch | shop | summary
    charge: 0,
    chargeDir: 1,
    wantDepth: 2.0,
    coins: 25,
    dayEarned: 0,
    catchKg: 0,
    quotaKg: QUOTA.kg,
    quotaPaid: false,
    gear: { rod: 0, line: 0, hook: 0, bait: 0 },
    owned: { rod: [0], line: [0], hook: [0], bait: [0] },
    ledger: [],
    lastCatch: null,
    catchTimer: 0,
    cast: null,
    bite: null,
    fight: null,
    force: null,
    shopTab: 'sell', // sell | rod | line | hook | bait
    shopIndex: 0,
    fishes: [],
    rings: [],
    drops: [],
    foam: [],
    texts: [],
    events: [],
    msg: { text: 'Hold Space or click to cast. Up/Down sets hook depth. M opens Market.', kind: 'info', t: 5.5 },
    stats: { caught: 0, snapped: 0, escaped: 0 },
    lake: buildLake(rng),
  };
  stockLake(g);
  return g;
}

/** Format a fractional hour (e.g. 16.75) as HH:MM. */
export function formatHour(hour) {
  const whole = Math.floor(hour);
  const mins = Math.floor((hour - whole) * 60);
  return `${String(whole).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/** Short label for the current light of day. */
export function timePhase(hour) {
  if (hour < 8.5) return 'Dawn';
  if (hour < 12) return 'Morning';
  if (hour < 16) return 'Afternoon';
  if (hour < 18.5) return 'Golden Hour';
  return 'Dusk';
}

/** Advance the day clock; restock fish on hour boundaries and wrap up at dusk. */
export function updateDay(g, dt) {
  g.t += dt;
  if (g.msg.t > 0) g.msg.t = Math.max(0, g.msg.t - dt);
  if (g.mode === 'shop' || g.mode === 'summary') return;

  const rate = g.mode === 'fight' || g.mode === 'catch' ? 0.35 : 1;
  g.hour += (dt * rate) / DAY.secondsPerHour;

  const hr = Math.floor(g.hour);
  if (hr !== g.lastStockHour && hr < DAY.end) {
    g.lastStockHour = hr;
    stockLake(g);
    if (hr === 17) say(g, 'Evening rise \u2014 pike, zander and tench are moving.', 'info', 3.4);
    if (hr === 18) say(g, 'Dusk settles over the Sunken Steeple. The Bellkeeper stirs.', 'bite', 3.6);
  }

  if (g.hour >= DAY.end && g.mode === 'idle') {
    g.hour = DAY.end;
    g.mode = 'summary';
  }
}

/** Start a fresh day keeping coins, owned gear, and equipped tackle. */
export function startNextDay(g) {
  g.day += 1;
  g.hour = DAY.start;
  g.lastStockHour = Math.floor(DAY.start);
  g.catchKg = 0;
  g.quotaPaid = false;
  g.dayEarned = 0;
  g.ledger = [];
  g.lastCatch = null;
  g.cast = null;
  g.bite = null;
  g.fight = null;
  g.mode = 'idle';
  stockLake(g);
  say(g, `Day ${g.day} \u2014 calm morning on the drowned lake.`, 'info', 3.2);
}
