// The lake renderer: sky palette by hour, distant hills, water cross-section, sun shafts,
// fallen alder, mill timbers, weeds, cruising fish, spot rules, curved/straight line, and HUD.
import { VIEW, WATER, FONT, MONO, SPOT_RULES } from './config.js';
import { clamp, lerp } from './random.js';
import { BED, SPOTS, bedY } from './lake.js';
import { fishLength } from './fish.js';
import { hookPosition, rodTip } from './cast.js';
import { drawBoatAndAngler, drawFallenAlder, drawFish, drawFloat, drawMillTimbers, drawSnags, drawSteeple } from './art.js';
import { drawHud } from './hud.js';

const SKY_KEYS = [
  { h: 6, top: [46, 62, 102], mid: [178, 128, 116], hor: [244, 189, 134], waterTop: [36, 94, 118], waterBot: [12, 30, 44], sun: [255, 226, 166], hill: '#374c5b' },
  { h: 10, top: [56, 116, 178], mid: [130, 182, 218], hor: [215, 232, 232], waterTop: [38, 114, 136], waterBot: [11, 36, 52], sun: [255, 248, 214], hill: '#3d5e63' },
  { h: 15, top: [54, 114, 170], mid: [136, 184, 212], hor: [224, 230, 214], waterTop: [36, 108, 128], waterBot: [12, 34, 48], sun: [255, 242, 194], hill: '#3b5759' },
  { h: 18, top: [46, 54, 96], mid: [164, 96, 88], hor: [244, 164, 92], waterTop: [46, 88, 104], waterBot: [12, 26, 40], sun: [255, 194, 112], hill: '#343b4e' },
  { h: 20, top: [19, 26, 54], mid: [66, 52, 82], hor: [148, 86, 84], waterTop: [22, 48, 68], waterBot: [8, 16, 28], sun: [240, 152, 112], hill: '#212639' },
];

const rgb = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function skyAt(hour) {
  const h = clamp(hour, 6, 20);
  for (let i = 1; i < SKY_KEYS.length; i++) {
    if (h <= SKY_KEYS[i].h) {
      const a = SKY_KEYS[i - 1];
      const b = SKY_KEYS[i];
      const t = (h - a.h) / (b.h - a.h);
      return {
        top: rgb(mixRgb(a.top, b.top, t)),
        mid: rgb(mixRgb(a.mid, b.mid, t)),
        hor: rgb(mixRgb(a.hor, b.hor, t)),
        waterTop: rgb(mixRgb(a.waterTop, b.waterTop, t)),
        waterBot: rgb(mixRgb(a.waterBot, b.waterBot, t)),
        sun: rgb(mixRgb(a.sun, b.sun, t)),
        hill: t < 0.5 ? a.hill : b.hill,
        dusk: clamp((h - 16.5) / 3.5, 0, 1),
      };
    }
  }
  return SKY_KEYS[SKY_KEYS.length - 1];
}

/** Draw the full game scene (sky, lake cross-section, structures, fish, rule callout, line, boat, HUD). */
export function renderGame(ctx, g) {
  const W = VIEW.width;
  const H = VIEW.height;
  const pal = skyAt(g.hour);

  ctx.save();
  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, WATER.surfaceY);
  skyGrad.addColorStop(0, pal.top);
  skyGrad.addColorStop(0.58, pal.mid);
  skyGrad.addColorStop(1, pal.hor);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, WATER.surfaceY + 2);

  // Sun disk marching across the sky with the hour
  const sunFrac = clamp((g.hour - 6) / 14, 0, 1);
  const sunX = lerp(240, 1080, sunFrac);
  const sunY = WATER.surfaceY - 38 - Math.sin(sunFrac * Math.PI) * 165;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  halo.addColorStop(0, pal.sun);
  halo.addColorStop(0.32, 'rgba(255, 224, 160, 0.36)');
  halo.addColorStop(1, 'rgba(255, 224, 160, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
  ctx.fill();

  // Soft layered sky clouds catching the hour's light
  drawClouds(ctx, g.t, pal);

  // Distant valley ridges
  ctx.fillStyle = pal.hill;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(0, WATER.surfaceY);
  ctx.lineTo(0, 228);
  ctx.quadraticCurveTo(210, 174, 440, 212);
  ctx.quadraticCurveTo(680, 166, 940, 216);
  ctx.quadraticCurveTo(1140, 182, 1280, 224);
  ctx.lineTo(1280, WATER.surfaceY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(0, WATER.surfaceY);
  ctx.lineTo(0, 250);
  ctx.quadraticCurveTo(180, 218, 390, 258);
  ctx.quadraticCurveTo(640, 232, 860, 266);
  ctx.quadraticCurveTo(1090, 226, 1280, 248);
  ctx.lineTo(1280, WATER.surfaceY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Shoreline pines on the far bank & reeds/cattails on the near shore
  drawShoreFlora(ctx, g.t, pal.dusk);

  // Water cross-section body
  const waterGrad = ctx.createLinearGradient(0, WATER.surfaceY, 0, H);
  waterGrad.addColorStop(0, pal.waterTop);
  waterGrad.addColorStop(0.45, '#1a495c');
  waterGrad.addColorStop(1, pal.waterBot);
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, WATER.surfaceY, W, H - WATER.surfaceY);

  // Subtle depth sun-rays angled from the sun
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER.surfaceY, W, H - WATER.surfaceY);
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const rx = 140 + i * 195 + Math.sin(g.t * 0.4 + i) * 14;
    const rg = ctx.createLinearGradient(rx, WATER.surfaceY, rx + 50, H);
    rg.addColorStop(0, 'rgba(215, 245, 235, 0.10)');
    rg.addColorStop(0.7, 'rgba(130, 200, 210, 0.02)');
    rg.addColorStop(1, 'rgba(130, 200, 210, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx - 22, WATER.surfaceY);
    ctx.lineTo(rx + 28, WATER.surfaceY);
    ctx.lineTo(rx + 96, H);
    ctx.lineTo(rx + 18, H);
    ctx.closePath();
    ctx.fill();
  }
  // Underwater surface caustic glints
  ctx.fillStyle = 'rgba(225, 248, 240, 0.16)';
  for (const gl of g.lake.glints) {
    const gx = gl.x + Math.sin(g.t * 1.4 + gl.phase) * 14;
    const gy = WATER.surfaceY + 6 + gl.y * 2.2;
    ctx.fillRect(gx, gy, gl.len * 1.6, 1.8);
  }
  ctx.restore();

  // Submerged structures across the entire cross-section
  drawFallenAlder(ctx);
  drawMillTimbers(ctx);
  drawSteeple(ctx, pal.dusk);
  drawSnags(ctx);

  // Swaying underwater weed stalks
  ctx.save();
  for (const s of g.lake.stalks) {
    const sway = Math.sin(g.t * 1.6 + s.phase) * 9;
    ctx.strokeStyle = s.tone > 0.5 ? '#265c44' : '#1f4b39';
    ctx.lineWidth = s.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.base + 2);
    ctx.quadraticCurveTo(s.x + sway * 0.6, s.base - s.h * 0.5, s.x + sway, s.base - s.h);
    ctx.stroke();
  }
  ctx.restore();

  // Lakebed terrain cross-section with layered earth strata & stones
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (const [bx, by] of BED) ctx.lineTo(bx, by);
  ctx.lineTo(W, H);
  ctx.closePath();
  const earthGrad = ctx.createLinearGradient(0, 320, 0, H);
  earthGrad.addColorStop(0, '#362d23');
  earthGrad.addColorStop(0.45, '#28211a');
  earthGrad.addColorStop(1, '#1b1612');
  ctx.fillStyle = earthGrad;
  ctx.fill();
  ctx.clip();
  // Subtle curved geological strata bands inside the cutaway
  ctx.strokeStyle = 'rgba(130, 108, 80, 0.14)';
  ctx.lineWidth = 10;
  for (const offset of [48, 118, 194, 270]) {
    ctx.beginPath();
    for (let i = 0; i < BED.length; i++) {
      const [bx, by] = BED[i];
      if (i === 0) ctx.moveTo(bx, by + offset);
      else ctx.lineTo(bx, by + offset);
    }
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = '#62523b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let i = 0; i < BED.length; i++) {
    const [bx, by] = BED[i];
    if (i === 0) ctx.moveTo(bx, by);
    else ctx.lineTo(bx, by);
  }
  ctx.stroke();
  for (const st of g.lake.stones) {
    ctx.fillStyle = st.tone > 0.5 ? '#4c4135' : '#383028';
    ctx.beginPath();
    ctx.ellipse(st.x, st.y, st.rx, st.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Depth ruler ticks along the right water margin so depth differences read at a glance
  ctx.save();
  ctx.font = `700 11px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(202, 226, 232, 0.55)';
  ctx.strokeStyle = 'rgba(202, 226, 232, 0.25)';
  ctx.lineWidth = 1;
  for (const m of [1, 3, 5, 7]) {
    const dy = WATER.surfaceY + m * WATER.pxPerMetre;
    if (dy > H - 20) continue;
    ctx.beginPath();
    ctx.moveTo(W - 44, dy);
    ctx.lineTo(W - 34, dy);
    ctx.stroke();
    ctx.fillText(`${m}m`, W - 48, dy + 4);
  }
  ctx.restore();

  // Every named lake spot labelled cleanly along the bed (left shore to snag trees)
  ctx.save();
  ctx.font = `800 13px ${FONT}`;
  ctx.textAlign = 'center';
  for (const sp of SPOTS) {
    if (sp.id === 'bank') continue;
    const cx = sp.labelX ?? (sp.x0 + sp.x1) * 0.5;
    const base = bedY(cx);
    const cy = base > H - 90 ? base - 16 : base + 22;
    ctx.fillStyle = 'rgba(10, 18, 24, 0.78)';
    ctx.fillText(sp.name.toUpperCase(), cx + 1, cy + 1);
    ctx.fillStyle = 'rgba(235, 243, 228, 0.90)';
    ctx.fillText(sp.name.toUpperCase(), cx, cy);
  }
  ctx.restore();

  // Floating underwater motes
  ctx.fillStyle = 'rgba(210, 238, 234, 0.22)';
  for (const m of g.lake.motes) {
    const mx = (m.x + g.t * m.speed) % W;
    const my = m.y + Math.sin(g.t + m.phase) * 4;
    if (my < bedY(mx) - 4) {
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Cruising ambient fish & shoal (drawn at their true lake model depths)
  for (const f of g.fishes) {
    const len = f.shoal ? 20 : fishLength(f.entry) * 0.82;
    const alpha = f.shoal ? 0.62 : 0.80;
    drawFish(ctx, f.entry.species, f.x, f.y, len, f.dir, f.tilt, f.phase, alpha);
  }

  // Approaching / nibbling biter fish
  if (g.mode === 'wait' && g.bite && g.bite.fish) {
    const bf = g.bite.fish;
    drawFish(ctx, bf.entry.species, bf.x, bf.y, bf.len, bf.dir, 0, bf.phase, 0.96);
  }

  // On-water rule annotation showing the live Drop-off rule (SPOT_RULES.dropoff) right where it applies
  if (g.mode !== 'catch' && g.mode !== 'shop' && g.mode !== 'summary') {
    drawSpotRuleCallout(ctx);
  }

  // Shimmering column of light from the sun (or moon at night) down to the waterline with 5 drifting glints
  drawLightColumn(ctx, g, sunX, sunY, pal);

  // Surface shimmer & lily pads
  ctx.strokeStyle = 'rgba(255, 248, 224, 0.62)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, WATER.surfaceY);
  for (let x = 0; x <= W; x += 24) {
    ctx.lineTo(x, WATER.surfaceY + Math.sin(g.t * 2.2 + x * 0.035) * 1.8);
  }
  ctx.stroke();

  for (const p of g.lake.pads) {
    const py = WATER.surfaceY + Math.sin(g.t * 1.8 + p.phase) * 1.3;
    ctx.fillStyle = p.tone > 0.5 ? '#356c42' : '#2b5936';
    ctx.beginPath();
    ctx.ellipse(p.x, py, p.r, p.r * 0.26, 0, 0.2, Math.PI * 2 - 0.2);
    ctx.fill();
  }

  // Spreading surface rings
  for (const r of g.rings) {
    ctx.strokeStyle = `rgba(240, 250, 248, ${clamp(r.life * 0.8, 0, 1)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(r.x, WATER.surfaceY + 1, r.r, r.r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Rod pose, boat, angler, line, float, and fighting fish
  const poseName = g.mode === 'fight' ? 'fight' : g.mode === 'charge' || g.mode === 'fly' ? 'cast' : g.mode === 'catch' ? 'hold' : 'sit';
  const bend = g.mode === 'fight' && g.fight ? g.fight.bend : g.mode === 'charge' ? 0.14 + g.charge * 0.42 : 0.06;
  const tip = rodTip(poseName, bend);

  // Fishing line
  if (g.mode === 'fly' && g.cast) {
    drawLine(ctx, tip.x, tip.y, g.cast.x, g.cast.y, 0.25, '#e8eef2');
    drawFloat(ctx, g.cast.x, g.cast.y, 0, false);
  } else if (g.mode === 'wait' && g.cast) {
    const biteAlert = Boolean(g.bite && g.bite.phase === 'take');
    const fy = WATER.surfaceY + g.cast.bob;
    const floatY = fy + (biteAlert ? 6 : 0);
    if (biteAlert) drawBiteRings(ctx, g.cast.x, WATER.surfaceY + 2, g.t);
    drawLine(ctx, tip.x, tip.y, g.cast.x, floatY, biteAlert ? 0.34 : 0.16, biteAlert ? '#ffd36b' : '#dfe8ee');
    const hk = hookPosition(g);
    if (hk) {
      ctx.strokeStyle = 'rgba(220, 236, 240, 0.6)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(g.cast.x, floatY + 8);
      ctx.lineTo(hk.x, hk.y);
      ctx.stroke();
      // Bait bead & live depth readout next to hook
      ctx.fillStyle = '#f2d06b';
      ctx.beginPath();
      ctx.arc(hk.x, hk.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#382a10';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(235, 246, 248, 0.82)';
      ctx.font = `700 12px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${g.cast.depth.toFixed(1)}m`, hk.x - 10, hk.y + 4);
      ctx.textAlign = 'left';
    }
    drawFloat(ctx, g.cast.x, floatY, g.cast.dip, biteAlert);
  } else if (g.mode === 'fight' && g.fight) {
    const f = g.fight;
    const scale = f.leap > 0 ? 1.3 : 1.18;
    const mouthX = f.x + f.dir * f.len * scale * 0.44;
    const mouthY = f.y;
    const lineCol = f.tension > 0.8 ? '#ff5940' : f.tension > 0.6 ? '#ffd166' : '#eef5f8';
    drawLine(ctx, tip.x, tip.y, mouthX, mouthY, f.tension, lineCol, f.tension > 0.78 ? 2.8 : 1.8);
    drawFish(ctx, f.entry.species, f.x, f.y, f.len * scale, f.dir, f.tilt, f.phase, 1);
  }

  // Boat & angler in foreground
  drawBoatAndAngler(ctx, g, tip);

  // Surface foam & splash droplets
  for (const fm of g.foam) {
    ctx.fillStyle = `rgba(246, 252, 255, ${clamp(fm.life * 0.75, 0, 1)})`;
    ctx.beginPath();
    ctx.ellipse(fm.x, WATER.surfaceY + 1, 24 * fm.power * (1.4 - fm.life * 0.5), 6.5 * fm.power, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(240, 252, 255, 0.9)';
  for (const d of g.drops) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // World floating texts
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'center';
  for (const tx of g.texts) {
    ctx.globalAlpha = clamp(tx.life, 0, 1);
    ctx.fillStyle = '#0f171e';
    ctx.fillText(tx.text, tx.x + 1.5, tx.y + 1.5);
    ctx.fillStyle = tx.colour;
    ctx.fillText(tx.text, tx.x, tx.y);
  }
  ctx.globalAlpha = 1;

  // All HUD overlays (kept out of the water)
  drawHud(ctx, g);
  ctx.restore();
}

/**
 * On-water rule annotation anchored directly to The Drop-off rock shelf.
 * The numbers (+25% bites, +18% drag on lines under 12 lb) are read directly from
 * config.js SPOT_RULES.dropoff and enforced in fish.js (chooseBiter/planBite) and reel.js (updateFight).
 */
function drawSpotRuleCallout(ctx) {
  const rule = SPOT_RULES.dropoff;
  const bitePct = Math.round(rule.biteBonus * 100);
  const dragPct = Math.round(rule.thinLinePenalty * 100);
  const bx = 678;
  const by = 446;
  const bw = 172;
  const bh = 58;
  const tipX = 710;
  const tipY = 538;

  ctx.save();
  // Thin gold leader line pointing straight to the drop-off ledge where the rule applies
  ctx.strokeStyle = 'rgba(255, 213, 107, 0.82)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx + 42, by + bh);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = '#ffd56b';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Translucent dark-water card sitting right on the Drop-off water pocket
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 8);
  ctx.fillStyle = 'rgba(11, 24, 34, 0.80)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 213, 107, 0.68)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd56b';
  ctx.font = `800 12px ${FONT}`;
  ctx.fillText(`DROP-OFF: +${bitePct}% BITES`, bx + 11, by + 18);
  ctx.fillStyle = '#e4f2f6';
  ctx.font = `700 11.5px ${MONO}`;
  ctx.fillText(`+${dragPct}% drag <${rule.labelLb} lb line`, bx + 11, by + 39);
  ctx.restore();
}

/** Three expanding concentric rings around the float during a live bite so a still frame reads unmistakably. */
function drawBiteRings(ctx, x, y, t) {
  ctx.save();
  const baseRadii = [34, 56, 80];
  const colours = [
    'rgba(255, 118, 86, 0.92)',
    'rgba(255, 214, 108, 0.78)',
    'rgba(242, 252, 255, 0.62)',
  ];
  for (let i = 0; i < 3; i++) {
    const expand = ((t * 1.15 + i * 0.33) % 1) * 14;
    const rx = baseRadii[i] + expand;
    const ry = rx * 0.27;
    ctx.strokeStyle = colours[i];
    ctx.lineWidth = 2.6 - i * 0.45;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLightColumn(ctx, g, lightX, lightY, pal) {
  const isNight = g.hour >= 19.2;
  const rgbStr = isNight ? '210, 228, 255' : '255, 222, 148';
  const glintCol = isNight ? '#e8f2ff' : '#fff2c4';
  const topY = Math.max(70, lightY);
  const surfY = WATER.surfaceY;

  ctx.save();
  // Vertical soft gradient column from light source down to the waterline and upper water
  const vGrad = ctx.createLinearGradient(0, topY, 0, surfY + 72);
  vGrad.addColorStop(0, `rgba(${rgbStr}, 0.04)`);
  vGrad.addColorStop(0.45, `rgba(${rgbStr}, 0.22)`);
  vGrad.addColorStop(0.76, `rgba(${rgbStr}, 0.34)`);
  vGrad.addColorStop(1, `rgba(${rgbStr}, 0)`);

  // Tapered soft vertical light shaft (narrower at source, wider at waterline)
  const layers = [
    { halfTop: 22, halfBot: 68, alpha: 0.32 },
    { halfTop: 12, halfBot: 40, alpha: 0.42 },
  ];
  for (const layer of layers) {
    ctx.globalAlpha = layer.alpha;
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.moveTo(lightX - layer.halfTop, topY);
    ctx.lineTo(lightX + layer.halfTop, topY);
    ctx.lineTo(lightX + layer.halfBot, surfY + 72);
    ctx.lineTo(lightX - layer.halfBot, surfY + 72);
    ctx.closePath();
    ctx.fill();
  }

  // 5 thin horizontal glints drifting slowly along the illuminated waterline
  ctx.fillStyle = glintCol;
  for (let i = 0; i < 5; i++) {
    const drift = Math.sin(g.t * (0.55 + i * 0.13) + i * 1.45) * (10 + i * 3);
    const w = 88 - i * 12;
    const gx = lightX + drift - w * 0.5;
    const gy = surfY + 1 + i * 8.5;
    ctx.globalAlpha = 0.78 - i * 0.12;
    ctx.fillRect(gx, gy, w, 2);
  }
  ctx.restore();
  void pal;
}

function drawClouds(ctx, t, pal) {
  const puffs = [
    { x: 180, y: 108, rx: 86, ry: 18 },
    { x: 240, y: 102, rx: 64, ry: 16 },
    { x: 540, y: 126, rx: 112, ry: 20 },
    { x: 615, y: 120, rx: 72, ry: 16 },
    { x: 980, y: 112, rx: 94, ry: 18 },
    { x: 1045, y: 108, rx: 60, ry: 14 },
  ];
  ctx.save();
  ctx.fillStyle = pal.hor;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const cx = (p.x + t * (2 + (i % 3))) % (VIEW.width + 200) - 100;
    ctx.beginPath();
    ctx.ellipse(cx, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShoreFlora(ctx, t, dusk) {
  ctx.save();
  // Cattails & shore reeds on the left bank
  for (let i = 0; i < 6; i++) {
    const x = 10 + i * 9;
    const base = Math.min(312, bedY(x) + 12);
    const h = 54 + (i % 3) * 18;
    const sway = Math.sin(t * 1.4 + i) * 4;
    ctx.strokeStyle = dusk > 0.5 ? '#2b3d2f' : '#3b5838';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.quadraticCurveTo(x + sway * 0.5, base - h * 0.5, x + sway, base - h);
    ctx.stroke();
    if (i % 2 === 1) {
      ctx.fillStyle = '#5c3c24';
      ctx.beginPath();
      ctx.ellipse(x + sway * 0.85, base - h + 12, 3, 9, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Pine silhouettes crowning the far bank on the right
  ctx.fillStyle = dusk > 0.5 ? '#1c262d' : '#263f38';
  for (const [px, ph] of [[1224, 72], [1252, 92], [1274, 68]]) {
    const py = bedY(px) + 4;
    ctx.beginPath();
    ctx.moveTo(px, py - ph);
    ctx.lineTo(px - 18, py);
    ctx.lineTo(px + 18, py);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLine(ctx, x0, y0, x1, y1, taut, colour, width = 1.6) {
  const tension = clamp(taut, 0, 1);
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  if (tension > 0.6) {
    // Above 60% tension the line pulls perfectly straight
    ctx.lineTo(x1, y1);
  } else {
    // Slack line hangs with a smooth catenary sag between rod tip and float
    const slack = (0.6 - tension) / 0.6;
    const midX = (x0 + x1) * 0.5;
    const midY = (y0 + y1) * 0.5 + slack * slack * 54;
    ctx.quadraticCurveTo(midX, midY, x1, y1);
  }
  ctx.stroke();
  ctx.restore();
}
