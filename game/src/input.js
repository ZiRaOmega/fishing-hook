// Keyboard and pointer input mapped onto logical game actions and clickable HUD regions.
import { VIEW } from './config.js';

const KEY_MAP = {
  Space: 'action',
  Enter: 'action',
  ArrowUp: 'depthUp',
  KeyW: 'depthUp',
  ArrowDown: 'depthDown',
  KeyS: 'depthDown',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyM: 'shop',
  KeyE: 'shop',
  Escape: 'cancel',
  KeyR: 'cancel',
};

/** Attach listeners to `canvas` and return a polled input reader with click hit callbacks. */
export function createInput(canvas, onHit, onGesture) {
  const held = new Set();
  const justPressed = new Set();
  let pointerHeld = false;

  const toView = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * VIEW.width,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * VIEW.height,
    };
  };

  window.addEventListener('keydown', (ev) => {
    const act = KEY_MAP[ev.code];
    if (!act) return;
    ev.preventDefault();
    if (onGesture) onGesture();
    if (!held.has(act)) justPressed.add(act);
    held.add(act);
  });

  window.addEventListener('keyup', (ev) => {
    const act = KEY_MAP[ev.code];
    if (act) held.delete(act);
  });

  window.addEventListener('blur', () => {
    held.clear();
    pointerHeld = false;
  });

  canvas.addEventListener('pointerdown', (ev) => {
    if (onGesture) onGesture();
    const pt = toView(ev);
    if (onHit && onHit(pt.x, pt.y)) return;
    pointerHeld = true;
    justPressed.add('action');
    held.add('action');
  });

  window.addEventListener('pointerup', () => {
    if (pointerHeld) {
      pointerHeld = false;
      held.delete('action');
    }
  });

  return {
    down(name) {
      return held.has(name);
    },
    pressed(name) {
      return justPressed.has(name);
    },
    clearFrame() {
      justPressed.clear();
    },
  };
}
