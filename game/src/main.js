// Boot, fixed-timestep simulation loop, pointer hit handling, and deterministic shot staging.
// ?shot=cover|cast|catch|market&seed=7 stages the scene, paints it, and sets window.__shotReady.
import { STEP, VIEW } from './config.js';
import { updateLake } from './lake.js';
import { driftFish } from './fish.js';
import { updateCast } from './cast.js';
import { startFight, updateFight } from './reel.js';
import { recordCatch, updateCatch } from './catch.js';
import { createGame, startNextDay, updateDay } from './day.js';
import { buyOrEquip, sellAllCatch, toggleShop, updateShop } from './shop.js';
import { renderGame } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '7', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

window.__shotErrors = [];
window.addEventListener('error', (ev) => window.__shotErrors.push(String(ev.message || ev.error)));
window.addEventListener('unhandledrejection', (ev) => window.__shotErrors.push(String(ev.reason)));

function stepSimulation(g, input, audio, dt) {
  updateDay(g, dt);
  driftFish(g, dt);
  updateLake(g, dt);

  if (input.pressed('shop') && (g.mode === 'idle' || g.mode === 'wait' || g.mode === 'shop')) {
    toggleShop(g);
  } else if (g.mode === 'shop') {
    updateShop(g, input);
  } else if (g.mode === 'summary') {
    if (input.pressed('action')) startNextDay(g);
  } else if (g.mode === 'catch') {
    updateCatch(g, input, dt);
  } else if (g.mode === 'fight') {
    const res = updateFight(g, input, dt);
    if (res === 'landed') recordCatch(g, g.fight.entry);
  } else {
    if (updateCast(g, input, dt) === 'hooked') startFight(g);
  }

  while (g.events.length > 0) {
    const ev = g.events.shift();
    if (audio) audio.play(ev);
  }
}

function handleUiHit(g, x, y) {
  const hits = g.uiHits ?? [];
  for (const h of hits) {
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
      if (h.id === 'toggleShop') toggleShop(g);
      else if (h.id === 'sellAll') sellAllCatch(g);
      else if (h.id === 'nextDay') startNextDay(g);
      else if (h.id.startsWith('tab:')) {
        g.shopTab = h.id.slice(4);
        g.shopIndex = 0;
      } else if (h.id.startsWith('buy:')) {
        const [, cat, idx] = h.id.split(':');
        buyOrEquip(g, cat, Number(idx));
      }
      return true;
    }
  }
  return false;
}

function runShot(name) {
  const g = stageShot(name, seed);
  renderGame(ctx, g);
  requestAnimationFrame(() => {
    renderGame(ctx, g);
    requestAnimationFrame(() => {
      window.__shotReady = true;
    });
  });
}

function runLive() {
  const g = createGame(seed);
  const audio = createAudio();
  const input = createInput(
    canvas,
    (x, y) => handleUiHit(g, x, y),
    () => audio.unlock(),
  );

  // Expose pure handle for automated playtest verification
  window.__tidewater = {
    state: g,
    step: (botInput, ticks = 1) => {
      for (let i = 0; i < ticks; i++) {
        if (botInput.decide) botInput.decide(g);
        stepSimulation(g, botInput, null, STEP);
      }
      renderGame(ctx, g);
    },
    toggleShop: () => {
      toggleShop(g);
      renderGame(ctx, g);
    },
    sellAll: () => {
      const earned = sellAllCatch(g);
      renderGame(ctx, g);
      return earned;
    },
    buyOrEquip: (cat, idx) => {
      const res = buyOrEquip(g, cat, idx);
      renderGame(ctx, g);
      return res;
    },
  };

  let last = performance.now();
  let acc = 0;
  let lastAnnounced = '';

  function frame(now) {
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    acc += dt;
    while (acc >= STEP) {
      stepSimulation(g, input, audio, STEP);
      input.clearFrame();
      acc -= STEP;
    }
    renderGame(ctx, g);
    if (statusEl && g.msg.text !== lastAnnounced) {
      lastAnnounced = g.msg.text;
      statusEl.textContent = lastAnnounced;
    }
    requestAnimationFrame(frame);
  }
  renderGame(ctx, g);
  requestAnimationFrame(frame);
}

if (shotName) runShot(shotName);
else runLive();
