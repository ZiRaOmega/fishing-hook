// Tidewater's numbers: the view, the day, the water, the rod, spot rules, and the four kinds of tackle.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DAY = { start: 6, end: 20, secondsPerHour: 30 };
export const QUOTA = { kg: 10, bonus: 50 };
export const WATER = { surfaceY: 300, pxPerMetre: 52 };
export const FISH_SCALE = 1.9;
export const ROD = {
  length: 250,
  poses: {
    sit: { x: 206, y: 230, angle: -30 },
    cast: { x: 204, y: 226, angle: -44 },
    fight: { x: 198, y: 212, angle: -38 },
    hold: { x: 194, y: 218, angle: -34 },
  },
};
export const CAST = { minDist: 18, maxDist: 920, gravity: 650, snagFrom: 960, snagOdds: 0.3, landAt: 95 };

/**
 * Real gameplay rules tied to specific lake spots.
 * Enforced in fish.js (chooseBiter / planBite) and reel.js (updateFight),
 * and formatted verbatim onto the water annotation in render.js.
 */
export const SPOT_RULES = {
  dropoff: {
    biteBonus: 0.25,       // +25% strike chance & faster bite approach on the drop-off shelf
    thinLineMax: 0.9,      // lines under 12 lb Braid (3 lb Gut = 0.8, 6 lb Silk = 0.9) rub the rock ledge
    thinLinePenalty: 0.18, // +18% tension rise when reeling a fish over the drop-off on a thin line
    labelLb: 12,
  },
};

export const RODS = [
  { name: 'Willow Pole', price: 0, reach: 0.78, reel: 1, lift: 1, note: 'A cut switch. Soft, short and forgiving.' },
  { name: 'Reed Whisker', price: 60, reach: 0.9, reel: 1.2, lift: 1.12, note: 'Winds in a middling fish without tiring the wrist.' },
  { name: 'Heron Rod', price: 150, reach: 1, reel: 1.4, lift: 1.28, note: 'Reaches the snag trees and lifts what lives there.' },
  { name: 'Bellrod', price: 280, reach: 1, reel: 1.65, lift: 1.55, note: 'Built to turn the Bellkeeper.' },
];
export const LINES = [
  { name: '3 lb Gut', price: 0, strength: 0.8, trace: false, note: 'Holds a roach. A pike\u2019s first run strains it.' },
  { name: '6 lb Silk', price: 50, strength: 0.9, trace: false, note: 'A step up. Pike teeth still cut it.' },
  { name: '12 lb Braid', price: 120, strength: 0.97, trace: true, note: 'On a wire trace: teeth cannot bite you off.' },
  { name: '20 lb Wire', price: 240, strength: 1, trace: true, note: 'Hard to break, even reeling into a run.' },
];
export const HOOKS = [
  { name: 'Finwire 18', price: 0, size: 0, maxKg: 1.2, note: 'Tiny. Perch and roach only.' },
  { name: 'Brook 10', price: 40, size: 1, maxKg: 4, note: 'Opens bream, tench and eel.' },
  { name: 'Lake 4', price: 110, size: 2, maxKg: 14, note: 'Pike, zander and carp can take it.' },
  { name: 'Bellhook 2/0', price: 230, size: 3, maxKg: 70, note: 'The only hook the Bellkeeper cannot throw.' },
];
export const BAITS = [
  { name: 'Garden Worm', price: 0, draw: { perch: 3, roach: 1, bream: 2, tench: 3, eel: 3 } },
  { name: 'Bread Flake', price: 15, draw: { roach: 3, bream: 3, carp: 2 } },
  { name: 'Sweetcorn', price: 30, draw: { tench: 2, bream: 2, carp: 3 } },
  { name: 'Silver Spoon', price: 90, draw: { perch: 2, pike: 3, zander: 2, bellkeeper: 1 } },
  { name: 'Live Minnow', price: 70, draw: { perch: 2, pike: 3, zander: 3, eel: 2, bellkeeper: 3 } },
];
export const FONT = '"Trebuchet MS", Lato, "DejaVu Sans", Arial, sans-serif';
export const MONO = '"DejaVu Sans Mono", "Liberation Mono", Menlo, monospace';
