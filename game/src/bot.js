// Pure-simulation autopilot for staged screenshots and headless playtests: casts to a chosen
// power, strikes the instant a bite opens, and modulates reel tension without snapping or slacking.
export function createBotInput(plan = {}) {
  const targetPower = plan.power ?? 0.56;
  const maxTension = plan.maxTension ?? 0.80;
  const minTension = plan.minTension ?? 0.34;
  let reeling = true;
  let pressed = new Set();
  let held = new Set();

  return {
    /** Compute inputs for the current tick of `g`. */
    decide(g) {
      pressed = new Set();
      held = new Set();
      if (g.mode === 'idle') {
        pressed.add('action');
        held.add('action');
      } else if (g.mode === 'charge') {
        if (g.charge < targetPower) held.add('action');
      } else if (g.mode === 'wait') {
        if (g.bite && g.bite.phase === 'take') {
          pressed.add('action');
          held.add('action');
        }
      } else if (g.mode === 'fight' && g.fight) {
        const f = g.fight;
        if (f.tension >= maxTension || (f.state === 'run' && f.tension >= maxTension - 0.10)) {
          reeling = false;
        } else if (f.tension <= minTension || (f.state === 'tire' && f.tension < maxTension - 0.08)) {
          reeling = true;
        }
        if (reeling) held.add('action');
      } else if (g.mode === 'catch' && plan.dismissCatch) {
        pressed.add('action');
      }
    },
    down(name) {
      return held.has(name);
    },
    pressed(name) {
      return pressed.has(name);
    },
  };
}
