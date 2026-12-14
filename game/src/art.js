// Procedural artwork: species-accurate fish illustrations, the angler's skiff, bending rod,
// cork float, fallen alder, sunken mill timbers, drowned church steeple, and standing snag trees.
import { WATER } from './config.js';
import { hash } from './random.js';
import { SPECIES_BY_ID } from './fish.js';
import { FALLEN_ALDER, MILL_TIMBERS, SNAGS, STEEPLE, bedY } from './lake.js';

/** Draw any species centred at (x, y), facing `dir` (+1 right, -1 left), scaled to pixel length `len`. */
export function drawFish(ctx, speciesId, x, y, len, dir = 1, tilt = 0, wag = 0, alpha = 1) {
  const sp = SPECIES_BY_ID[speciesId];
  if (!sp) return;
  const a = sp.art;
  const L = Math.max(14, len);
  const H = L * a.depth;
  const sway = Math.sin(wag) * L * 0.045;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(tilt);

  // Tail fin
  ctx.fillStyle = a.fin;
  ctx.strokeStyle = a.ink;
  ctx.lineWidth = Math.max(1, L * 0.015);
  const tx = -L * 0.46;
  const th = H * (0.65 + a.tailH);
  if (a.tail === 'fork') {
    ctx.beginPath();
    ctx.moveTo(tx + L * 0.04, -H * a.ped);
    ctx.lineTo(tx - L * 0.19, -th + sway);
    ctx.lineTo(tx - L * 0.09, sway * 0.5);
    ctx.lineTo(tx - L * 0.19, th + sway);
    ctx.lineTo(tx + L * 0.04, H * a.ped);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (a.tail === 'round') {
    ctx.beginPath();
    ctx.moveTo(tx + L * 0.05, -H * a.ped * 1.1);
    ctx.quadraticCurveTo(tx - L * 0.22, sway, tx + L * 0.05, H * a.ped * 1.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Dorsal fin
  ctx.fillStyle = a.fin;
  if (a.dorsal === 'spiny') {
    ctx.beginPath();
    ctx.moveTo(-L * 0.18, -H * 0.42);
    for (let i = 0; i < 6; i++) {
      const px = -L * 0.16 + i * L * 0.055;
      ctx.lineTo(px, -H * 0.96);
      ctx.lineTo(px + L * 0.028, -H * 0.56);
    }
    ctx.lineTo(L * 0.18, -H * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (a.dorsal === 'double') {
    ctx.beginPath();
    ctx.moveTo(-L * 0.24, -H * 0.44);
    ctx.lineTo(-L * 0.14, -H * 0.94);
    ctx.lineTo(-L * 0.03, -H * 0.46);
    ctx.lineTo(L * 0.08, -H * 0.92);
    ctx.lineTo(L * 0.2, -H * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (a.dorsal === 'back') {
    ctx.beginPath();
    ctx.moveTo(-L * 0.36, -H * 0.36);
    ctx.quadraticCurveTo(-L * 0.28, -H * 0.98, -L * 0.16, -H * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (a.dorsal === 'longmid') {
    ctx.beginPath();
    ctx.moveTo(-L * 0.28, -H * 0.4);
    ctx.quadraticCurveTo(0, -H * 0.94, L * 0.16, -H * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (a.dorsal === 'long') {
    ctx.beginPath();
    ctx.moveTo(-L * 0.48, -H * 0.3);
    ctx.quadraticCurveTo(-L * 0.08, -H * 0.84, L * 0.2, -H * 0.36);
    ctx.closePath();
    ctx.fill();
  } else if (a.dorsal === 'mid') {
    ctx.beginPath();
    ctx.moveTo(-L * 0.12, -H * 0.44);
    ctx.quadraticCurveTo(L * 0.02, -H * 0.96, L * 0.14, -H * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Ventral / pectoral fins
  ctx.fillStyle = a.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.08, H * 0.32);
  ctx.lineTo(-L * 0.04, H * 0.78);
  ctx.lineTo(L * 0.16, H * 0.44);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-L * 0.18, H * 0.3);
  ctx.lineTo(-L * 0.28, H * 0.68);
  ctx.lineTo(-L * 0.08, H * 0.38);
  ctx.closePath();
  ctx.fill();

  // Body silhouette
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.34, -H * 0.56, -L * 0.12, -H * (0.58 + a.peak), tx + L * 0.03, -H * a.ped + sway * 0.35);
    ctx.lineTo(tx + L * 0.03, H * a.ped + sway * 0.35);
    ctx.bezierCurveTo(-L * 0.12, H * 0.54, L * 0.34, H * 0.52, L * 0.5, 0);
    ctx.closePath();
  };

  const grad = ctx.createLinearGradient(0, -H * 0.55, 0, H * 0.55);
  grad.addColorStop(0, a.back);
  grad.addColorStop(0.56, a.back);
  grad.addColorStop(0.72, a.belly);
  grad.addColorStop(1, a.belly);
  bodyPath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Species markings clipped to body
  ctx.save();
  bodyPath();
  ctx.clip();
  const rnd = hash(speciesId);
  if (a.pattern === 'bars' || a.pattern === 'stripes') {
    ctx.fillStyle = a.ink;
    ctx.globalAlpha = alpha * (a.pattern === 'bars' ? 0.52 : 0.38);
    const n = a.bars || 7;
    for (let i = 0; i < n; i++) {
      const bx = L * 0.26 - (i / n) * L * 0.62;
      ctx.beginPath();
      ctx.moveTo(bx - L * 0.025, -H * 0.6);
      ctx.lineTo(bx + L * 0.025, -H * 0.6);
      ctx.lineTo(bx + L * 0.008, H * 0.18);
      ctx.lineTo(bx - L * 0.012, H * 0.18);
      ctx.closePath();
      ctx.fill();
    }
  } else if (a.pattern === 'spots' || a.pattern === 'mottle') {
    ctx.fillStyle = a.ink;
    ctx.globalAlpha = alpha * 0.55;
    const count = a.bars || 16;
    for (let i = 0; i < count; i++) {
      const sx = (rnd() - 0.55) * L * 0.72;
      const sy = (rnd() - 0.55) * H * 0.72;
      ctx.beginPath();
      ctx.ellipse(sx, sy, L * 0.032, H * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (a.pattern === 'scales') {
    ctx.strokeStyle = a.ink;
    ctx.globalAlpha = alpha * 0.28;
    ctx.lineWidth = Math.max(0.8, L * 0.012);
    for (let row = -2; row <= 2; row++) {
      for (let col = -4; col <= 3; col++) {
        ctx.beginPath();
        ctx.arc(col * L * 0.085 + (row & 1 ? L * 0.04 : 0), row * H * 0.16, L * 0.048, -0.7, 0.7);
        ctx.stroke();
      }
    }
  } else if (a.pattern === 'sheen') {
    ctx.fillStyle = '#fff9de';
    ctx.globalAlpha = alpha * 0.22;
    ctx.fillRect(-L * 0.3, -H * 0.15, L * 0.68, H * 0.36);
  }
  // Wet specular stripe along upper flank
  ctx.globalAlpha = alpha * 0.24;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(L * 0.04, -H * 0.24, L * 0.28, H * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Body outline and gill plate
  bodyPath();
  ctx.strokeStyle = a.ink;
  ctx.lineWidth = Math.max(1.1, L * 0.018);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(L * 0.22, 0, H * 0.34, Math.PI * 0.65, Math.PI * 1.35);
  ctx.strokeStyle = a.ink;
  ctx.lineWidth = Math.max(1, L * 0.016);
  ctx.stroke();

  // Barbels / whiskers for carp & bellkeeper
  if (a.whiskers) {
    ctx.strokeStyle = a.ink;
    ctx.lineWidth = Math.max(1.2, L * 0.016);
    for (let i = 0; i < a.whiskers; i++) {
      const k = i - (a.whiskers - 1) / 2;
      ctx.beginPath();
      ctx.moveTo(L * 0.46, H * 0.06);
      ctx.quadraticCurveTo(L * 0.56, H * (0.14 + k * 0.18), L * 0.61, H * (0.34 + k * 0.16));
      ctx.stroke();
    }
  }

  // Eye
  const ex = L * 0.34;
  const ey = -H * 0.12;
  const er = Math.max(2, H * 0.16);
  ctx.fillStyle = a.eye;
  ctx.beginPath();
  ctx.arc(ex, ey, er, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111618';
  ctx.beginPath();
  ctx.arc(ex + er * 0.18, ey, er * 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ex - er * 0.2, ey - er * 0.24, er * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Draw the submerged fallen alder leaning from the near bank into the left basin (perch & roach cover). */
export function drawFallenAlder(ctx) {
  const f = FALLEN_ALDER;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER.surfaceY, 1280, 720 - WATER.surfaceY);
  ctx.clip();

  // Soft shadow cast on the silt bed under the trunk
  ctx.strokeStyle = 'rgba(8, 18, 24, 0.42)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.rootX + 20, f.rootY + 42);
  ctx.quadraticCurveTo(156, 444, f.tipX, f.tipY + 10);
  ctx.stroke();

  // Main drowned trunk tapering down toward the bed
  ctx.strokeStyle = '#3f3224';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(f.rootX, f.rootY + 12);
  ctx.quadraticCurveTo(148, 412, f.tipX - 8, f.tipY - 2);
  ctx.stroke();

  // Upper bark highlight catching water light
  ctx.strokeStyle = '#5c4b36';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.rootX + 6, f.rootY + 10);
  ctx.quadraticCurveTo(148, 405, f.tipX - 18, f.tipY - 8);
  ctx.stroke();

  // Tangled submerged root crown near the bank
  ctx.strokeStyle = '#33271c';
  ctx.lineWidth = 5;
  const roots = [
    [f.rootX + 12, f.rootY + 20, 42, 376],
    [f.rootX + 26, f.rootY + 34, 86, 426],
    [f.rootX + 36, f.rootY + 40, 110, 466],
  ];
  for (const [x0, y0, x1, y1] of roots) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5 - 8, (y0 + y1) * 0.5 + 10, x1, y1);
    ctx.stroke();
  }

  // Spreading branches creating ambush pockets for perch & roach
  const limbs = [
    [138, 396, 174, 344, 6],
    [174, 344, 212, 332, 3],
    [170, 414, 224, 376, 5.5],
    [224, 376, 266, 368, 2.8],
    [206, 434, 266, 422, 4.5],
    [152, 408, 134, 462, 4.5],
    [214, 444, 246, 476, 4],
  ];
  for (const [x0, y0, x1, y1, lw] of limbs) {
    ctx.strokeStyle = lw > 4 ? '#3c3023' : '#4f4130';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Mossy algae tufts clinging to the upper trunk
  ctx.fillStyle = 'rgba(66, 114, 74, 0.55)';
  for (const [mx, my, mr] of [[116, 376, 9], [164, 404, 11], [212, 432, 9], [180, 346, 7]]) {
    ctx.beginPath();
    ctx.ellipse(mx, my, mr, mr * 0.45, 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw the sunken oak mill timbers & half-buried waterwheel on the left-middle basin. */
export function drawMillTimbers(ctx) {
  const m = MILL_TIMBERS;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER.surfaceY, 1280, 720 - WATER.surfaceY);
  ctx.clip();

  // Submerged stone mill-race footing blocks along the bed
  const blocks = [
    [300, 456, 42, 26],
    [340, 460, 46, 24],
    [408, 452, 36, 24],
  ];
  for (const [bx, by, bw, bh] of blocks) {
    ctx.fillStyle = '#2d3b40';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#1b262a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);
  }

  // Half-buried spoked wooden millwheel resting behind the cribbing
  ctx.save();
  ctx.translate(m.wheelX, m.wheelY);
  ctx.strokeStyle = '#473626';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, m.wheelR, Math.PI * 0.88, Math.PI * 2.12);
  ctx.stroke();
  ctx.strokeStyle = '#5e4934';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, m.wheelR - 9, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  // Wheel spokes & paddle boards
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.25;
    ctx.strokeStyle = '#3b2d1f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * (m.wheelR + 5), Math.sin(ang) * (m.wheelR + 5));
    ctx.stroke();
  }
  ctx.fillStyle = '#2b2016';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Vertical sunken oak pilings
  const pilings = [
    { x: 312, top: 394 },
    { x: 356, top: 406 },
    { x: 432, top: 414 },
  ];
  for (const p of pilings) {
    const base = bedY(p.x) + 4;
    ctx.fillStyle = '#3b2e21';
    ctx.fillRect(p.x - 5, p.top, 10, base - p.top);
    ctx.fillStyle = '#52412f';
    ctx.fillRect(p.x - 5, p.top, 3, base - p.top);
  }

  // Heavy horizontal & leaning hand-hewn oak beams
  ctx.strokeStyle = '#463727';
  ctx.lineWidth = 9;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(302, 424);
  ctx.lineTo(384, 434);
  ctx.moveTo(324, 452);
  ctx.lineTo(442, 438);
  ctx.stroke();

  ctx.strokeStyle = '#624e38';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(302, 420);
  ctx.lineTo(384, 430);
  ctx.moveTo(324, 448);
  ctx.lineTo(442, 434);
  ctx.stroke();

  // Iron bolt heads & waterweed fringe on the beams
  ctx.fillStyle = '#1e2528';
  for (const [ix, iy] of [[312, 425], [356, 430], [356, 449], [432, 439]]) {
    ctx.beginPath();
    ctx.arc(ix, iy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw the drowned church steeple standing through the water and down to the lakebed. */
export function drawSteeple(ctx, duskFactor) {
  const s = STEEPLE;
  ctx.save();
  // Submerged stone masonry (below surface)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER.surfaceY, 1280, 720 - WATER.surfaceY);
  ctx.clip();
  ctx.fillStyle = '#253942';
  ctx.fillRect(s.x - s.half, WATER.surfaceY, s.half * 2, s.bed - WATER.surfaceY);
  ctx.fillStyle = '#1b2c34';
  ctx.fillRect(s.x + 6, WATER.surfaceY, s.half - 6, s.bed - WATER.surfaceY);
  // Submerged arched nave window
  ctx.fillStyle = '#101d23';
  ctx.beginPath();
  ctx.arc(s.x, 420, 14, Math.PI, 0);
  ctx.lineTo(s.x + 14, 466);
  ctx.lineTo(s.x - 14, 466);
  ctx.closePath();
  ctx.fill();
  // Mossy masonry seams
  ctx.strokeStyle = 'rgba(130, 175, 160, 0.16)';
  ctx.lineWidth = 1;
  for (let y = WATER.surfaceY + 24; y < s.bed - 12; y += 26) {
    ctx.beginPath();
    ctx.moveTo(s.x - s.half, y);
    ctx.lineTo(s.x + s.half, y);
    ctx.stroke();
  }
  ctx.restore();

  // Emergent belfry & slate spire above water
  const lit = duskFactor > 0.5 ? '#5b5660' : '#6f6c68';
  const shade = duskFactor > 0.5 ? '#3a3843' : '#4a4a48';
  ctx.fillStyle = lit;
  ctx.fillRect(s.x - s.half, s.wall, s.half * 2, WATER.surfaceY - s.wall + 2);
  ctx.fillStyle = shade;
  ctx.fillRect(s.x + 6, s.wall, s.half - 6, WATER.surfaceY - s.wall + 2);

  // Belfry open arch + hanging iron bell
  ctx.fillStyle = '#1d2229';
  ctx.beginPath();
  ctx.arc(s.x, s.wall + 8, 12, Math.PI, 0);
  ctx.lineTo(s.x + 12, WATER.surfaceY - 4);
  ctx.lineTo(s.x - 12, WATER.surfaceY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3c3329';
  ctx.beginPath();
  ctx.moveTo(s.x - 6, s.wall + 14);
  ctx.lineTo(s.x + 6, s.wall + 14);
  ctx.lineTo(s.x + 8, s.wall + 23);
  ctx.lineTo(s.x - 8, s.wall + 23);
  ctx.closePath();
  ctx.fill();

  // Spire roof
  ctx.fillStyle = '#333b44';
  ctx.beginPath();
  ctx.moveTo(s.x, s.spire);
  ctx.lineTo(s.x - s.half - 6, s.wall + 2);
  ctx.lineTo(s.x + s.half + 6, s.wall + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1f252c';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Cross finial
  ctx.strokeStyle = '#2a3038';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x, s.spire);
  ctx.lineTo(s.x, s.spire - 16);
  ctx.moveTo(s.x - 6, s.spire - 11);
  ctx.lineTo(s.x + 6, s.spire - 11);
  ctx.stroke();
  ctx.restore();
}

/** Draw the three drowned dead trees on the far side of the steeple. */
export function drawSnags(ctx) {
  ctx.save();
  for (let i = 0; i < SNAGS.length; i++) {
    const t = SNAGS[i];
    const base = bedY(t.x);
    // Submerged trunk
    ctx.strokeStyle = '#1b2b30';
    ctx.lineWidth = 9 - i;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(t.x, base + 4);
    ctx.lineTo(t.x - 4, WATER.surfaceY);
    ctx.stroke();
    // Submerged snaggy roots/branches
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(t.x - 2, WATER.surfaceY + 60);
    ctx.lineTo(t.x - 32, WATER.surfaceY + 92);
    ctx.moveTo(t.x - 1, WATER.surfaceY + 125);
    ctx.lineTo(t.x + 28, WATER.surfaceY + 150);
    ctx.stroke();

    // Above-water weathered trunk & bare branches
    ctx.strokeStyle = '#473e37';
    ctx.lineWidth = 7 - i * 0.6;
    ctx.beginPath();
    ctx.moveTo(t.x - 4, WATER.surfaceY + 2);
    ctx.lineTo(t.x + 2, t.top);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(t.x - 1, t.top + 38);
    ctx.lineTo(t.x - 26, t.top + 14);
    ctx.moveTo(t.x, t.top + 24);
    ctx.lineTo(t.x + 24, t.top + 6);
    ctx.moveTo(t.x + 1, t.top + 56);
    ctx.lineTo(t.x + 22, t.top + 42);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw the wooden skiff, seated angler, and bending fishing rod. */
export function drawBoatAndAngler(ctx, g, tip) {
  const bob = Math.sin(g.t * 1.9) * 2.2;
  const y0 = WATER.surfaceY + bob;
  ctx.save();
  ctx.translate(0, bob);

  // Boat shadow in water
  ctx.fillStyle = 'rgba(10, 22, 30, 0.34)';
  ctx.beginPath();
  ctx.ellipse(158, WATER.surfaceY + 16, 86, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Angler silhouette (coat, oilskin hat, arms)
  const lean = g.mode === 'fight' ? -10 : g.mode === 'charge' ? -6 : 0;
  const ax = 178 + lean;
  const ay = WATER.surfaceY - 38;
  // Torso
  ctx.fillStyle = '#314c42';
  ctx.beginPath();
  ctx.moveTo(ax - 15, ay + 24);
  ctx.quadraticCurveTo(ax - 18, ay - 4, ax - 4, ay - 16);
  ctx.lineTo(ax + 14, ay - 14);
  ctx.quadraticCurveTo(ax + 20, ay + 6, ax + 14, ay + 24);
  ctx.closePath();
  ctx.fill();
  // Scarf / collar accent
  ctx.fillStyle = '#c45b33';
  ctx.fillRect(ax - 6, ay - 17, 18, 6);
  // Head
  ctx.fillStyle = '#e1b894';
  ctx.beginPath();
  ctx.arc(ax + 4, ay - 27, 9.5, 0, Math.PI * 2);
  ctx.fill();
  // Oilskin brimmed hat
  ctx.fillStyle = '#d39b32';
  ctx.beginPath();
  ctx.ellipse(ax + 4, ay - 33, 18, 4.5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ax + 3, ay - 34, 10, Math.PI, 0);
  ctx.fill();
  // Forearm reaching toward rod butt
  ctx.strokeStyle = '#294037';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax + 8, ay - 6);
  ctx.lineTo(tip.buttX, tip.buttY - bob);
  ctx.stroke();

  // Wooden skiff hull (clinker planks)
  ctx.fillStyle = '#6c4228';
  ctx.beginPath();
  ctx.moveTo(64, WATER.surfaceY - 12);
  ctx.lineTo(246, WATER.surfaceY - 18);
  ctx.quadraticCurveTo(234, WATER.surfaceY + 12, 206, WATER.surfaceY + 14);
  ctx.lineTo(94, WATER.surfaceY + 14);
  ctx.quadraticCurveTo(70, WATER.surfaceY + 10, 64, WATER.surfaceY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3d2213';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Gunwale trim & plank seams
  ctx.strokeStyle = '#a06c44';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, WATER.surfaceY - 12);
  ctx.lineTo(246, WATER.surfaceY - 18);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 20, 10, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(74, WATER.surfaceY - 2);
  ctx.lineTo(238, WATER.surfaceY - 5);
  ctx.moveTo(84, WATER.surfaceY + 6);
  ctx.lineTo(226, WATER.surfaceY + 5);
  ctx.stroke();
  // Keepnet & tackle box in bow
  ctx.fillStyle = '#9c3a2a';
  ctx.fillRect(102, WATER.surfaceY - 24, 28, 12);
  ctx.strokeStyle = '#401811';
  ctx.strokeRect(102, WATER.surfaceY - 24, 28, 12);

  ctx.restore();

  // Rod & reel drawn in world space so tip matches fishing line start exactly
  ctx.save();
  // Reel spool near butt
  ctx.fillStyle = '#d4aa56';
  ctx.beginPath();
  ctx.arc(tip.buttX + 18, tip.buttY - 6, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#332717';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Bending rod blank (tapered quadratic curve)
  ctx.strokeStyle = g.gear.rod >= 2 ? '#2c3d49' : '#734b29';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tip.buttX, tip.buttY);
  ctx.quadraticCurveTo(tip.ctrlX, tip.ctrlY, tip.x, tip.y);
  ctx.stroke();

  ctx.strokeStyle = '#e7c67d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(tip.buttX, tip.buttY);
  ctx.quadraticCurveTo(tip.ctrlX, tip.ctrlY, tip.x, tip.y);
  ctx.stroke();
  ctx.restore();
  void y0;
}

/** Draw the red-and-cream cork float on the water surface (or in flight). */
export function drawFloat(ctx, x, y, dip = 0, biteAlert = false) {
  const dy = y + dip * 7;
  ctx.save();
  // Bite warning halo visible in a still frame
  if (biteAlert) {
    ctx.strokeStyle = '#ff4b36';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(x, WATER.surfaceY + 2, 24, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 198, 70, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, WATER.surfaceY + 2, 38, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Stem
  ctx.strokeStyle = '#1b2429';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, dy - 16);
  ctx.lineTo(x, dy + 11);
  ctx.stroke();
  // Cork body
  ctx.fillStyle = biteAlert ? '#ff3b2f' : '#e64935';
  ctx.beginPath();
  ctx.ellipse(x, dy - 4, 6.5, 9, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8f0dc';
  ctx.beginPath();
  ctx.ellipse(x, dy - 4, 6.5, 9, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#251a14';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(x, dy - 4, 6.5, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
