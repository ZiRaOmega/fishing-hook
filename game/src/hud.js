// Interface kept out of the water: top strip (clock, quota, coins, catch count, gear),
// ON THE LAKE live species panel, cast power bar, fight tension gauge, catch card, market, and summary.
import { BAITS, FONT, HOOKS, LINES, MONO, QUOTA, RODS, VIEW } from './config.js';
import { clamp } from './random.js';
import { spotAt } from './lake.js';
import { SPECIES_BY_ID, describeLakeActivity } from './fish.js';
import { castTargetX } from './cast.js';
import { bestOfDay, dayWorth, unsoldCatches, unsoldValue } from './catch.js';
import { formatHour, timePhase } from './day.js';
import { SHOP_TABS, catalogFor } from './shop.js';
import { drawFish } from './art.js';

function roundBox(ctx, x, y, w, h, r, fill, stroke = null, lw = 1.5) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** Paint every HUD layer for the current mode and return clickable regions for pointer input. */
export function drawHud(ctx, g) {
  const hits = [];
  drawTopBar(ctx, g, hits);
  const showLakePanel = g.mode !== 'shop' && g.mode !== 'summary';
  if (showLakePanel) drawLakePanel(ctx, g);
  if (g.mode === 'charge' || (g.mode === 'wait' && g.cast && g.cast.age < 12)) drawPowerMeter(ctx, g);
  if (g.mode === 'wait' && g.bite && g.bite.phase === 'take') drawStrikeCallout(ctx, g);
  if (g.mode === 'fight' && g.fight) drawTensionPanel(ctx, g);
  if (g.mode === 'catch' && g.lastCatch) drawCatchCard(ctx, g);
  if (g.mode === 'shop') drawMarketOverlay(ctx, g, hits);
  if (g.mode === 'summary') drawDaySummary(ctx, g, hits);
  if (showLakePanel && g.msg.t > 0) drawNoticeRibbon(ctx, g);
  g.uiHits = hits;
}

/** Live panel beside the water listing every active species, hooked fish first, from simulation state. */
function drawLakePanel(ctx, g) {
  const rows = describeLakeActivity(g);
  const x = 14;
  const y = 532;
  const w = 514;
  const h = 176;
  roundBox(ctx, x, y, w, h, 11, 'rgba(13, 24, 34, 0.90)', 'rgba(204, 226, 232, 0.30)', 1.5);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd56b';
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText('ON THE LAKE', x + 14, y + 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9ec0cc';
  ctx.font = `700 11px ${MONO}`;
  ctx.fillText(`${rows.length} ACTIVE SPECIES`, x + w - 14, y + 18);
  ctx.textAlign = 'left';

  // Hairline divider under header
  ctx.strokeStyle = 'rgba(204, 226, 232, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 31);
  ctx.lineTo(x + w - 12, y + 31);
  ctx.stroke();

  const visible = rows.slice(0, 7);
  const rowH = Math.min(22, Math.floor((h - 38) / Math.max(1, visible.length)));
  for (let i = 0; i < visible.length; i++) {
    const r = visible[i];
    const ry = y + 35 + i * rowH;
    const midY = ry + rowH * 0.5;
    if (r.highlight) {
      roundBox(
        ctx,
        x + 8,
        ry + 1,
        w - 16,
        rowH - 2,
        6,
        r.highlight === 'hooked' ? 'rgba(235, 92, 62, 0.24)' : 'rgba(242, 193, 78, 0.20)',
        r.highlight === 'hooked' ? 'rgba(255, 118, 86, 0.72)' : 'rgba(255, 213, 107, 0.65)',
        1.2,
      );
    }
    const sp = SPECIES_BY_ID[r.species];
    ctx.fillStyle = r.highlight === 'hooked' ? '#ff7c66' : sp ? sp.art.fin : '#9ec4d0';
    ctx.beginPath();
    ctx.arc(x + 19, midY, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = r.highlight ? '#ffe8a4' : '#f2f7f8';
    ctx.font = `800 12.5px ${FONT}`;
    ctx.fillText(r.name, x + 30, midY);
    const nameW = ctx.measureText(r.name).width;

    ctx.fillStyle = r.highlight ? '#fff4d6' : '#bfd6de';
    ctx.font = `${r.highlight ? 700 : 600} 12px ${FONT}`;
    ctx.fillText(` \u2014 ${r.detail}`, x + 30 + nameW, midY);
  }
}

function drawTopBar(ctx, g, hits) {
  roundBox(ctx, 14, 12, VIEW.width - 28, 56, 12, 'rgba(13, 24, 34, 0.86)', 'rgba(218, 232, 238, 0.22)', 1.5);

  // Clock & day phase
  ctx.fillStyle = '#f5ecd7';
  ctx.font = `800 22px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatHour(g.hour), 32, 33);
  ctx.fillStyle = '#b9cbd3';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(`DAY ${g.day} \u2022 ${timePhase(g.hour).toUpperCase()}`, 32, 54);

  // Quota progress bar
  const qx = 186;
  const qw = 250;
  const qFrac = clamp(g.catchKg / g.quotaKg, 0, 1);
  ctx.fillStyle = '#d3e2e6';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`QUOTA  ${g.catchKg.toFixed(1)} / ${g.quotaKg} kg`, qx, 28);
  roundBox(ctx, qx, 40, qw, 14, 7, 'rgba(255,255,255,0.12)');
  roundBox(ctx, qx, 40, Math.max(10, qw * qFrac), 14, 7, g.quotaPaid ? '#6be28a' : '#f2b84b');

  // Catch count & Coins
  ctx.fillStyle = '#f8f2df';
  ctx.font = `800 18px ${FONT}`;
  ctx.fillText(`CATCH: ${g.ledger.length}`, 474, 32);
  ctx.fillStyle = '#9ec4d0';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(`NET VALUE ${unsoldValue(g)}c`, 474, 52);

  ctx.fillStyle = '#ffd56b';
  ctx.font = `800 21px ${MONO}`;
  ctx.fillText(`${g.coins}c`, 634, 32);
  ctx.fillStyle = '#b9cbd3';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText(`DAY WORTH ${dayWorth(g)}c`, 634, 52);

  // Equipped tackle summary
  const gearLine = `${RODS[g.gear.rod].name} \u2022 ${LINES[g.gear.line].name}`;
  const gearLine2 = `${HOOKS[g.gear.hook].name} \u2022 ${BAITS[g.gear.bait].name} \u2022 Depth ${g.wantDepth.toFixed(1)}m`;
  ctx.fillStyle = '#e4eff2';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(gearLine, 810, 30);
  ctx.fillStyle = '#9fbac6';
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(gearLine2, 810, 50);

  // Market button
  const bx = VIEW.width - 144;
  const by = 21;
  const bw = 118;
  const bh = 38;
  roundBox(ctx, bx, by, bw, bh, 8, g.mode === 'shop' ? '#f2b84b' : '#254a5c', '#9fd2e2', 1.5);
  ctx.fillStyle = g.mode === 'shop' ? '#142028' : '#f5f8f9';
  ctx.font = `800 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(g.mode === 'shop' ? 'CLOSE [M]' : 'MARKET [M]', bx + bw / 2, by + bh / 2 + 1);
  hits.push({ id: 'toggleShop', x: bx, y: by, w: bw, h: bh });
  ctx.textAlign = 'left';
}

function drawPowerMeter(ctx, g) {
  const x = 36;
  const y = 86;
  const w = 290;
  const h = 80;
  const pwr = g.mode === 'charge' ? g.charge : (g.cast?.power ?? g.charge);
  const targetX = g.mode === 'charge' ? castTargetX(g, pwr) : (g.cast?.x ?? castTargetX(g, pwr));
  const spot = spotAt(targetX);
  const dep = g.mode === 'charge' ? g.wantDepth : (g.cast?.depth ?? g.wantDepth);
  roundBox(ctx, x, y, w, h, 10, 'rgba(13, 24, 34, 0.90)', 'rgba(244, 214, 128, 0.70)', 2);
  ctx.fillStyle = '#f8f0dc';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText(`CAST POWER  ${Math.round(pwr * 100)}%`, x + 16, y + 24);
  ctx.fillStyle = '#ffd56b';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(`Spot: ${spot.name} \u2022 ${dep.toFixed(1)} m`, x + 16, y + 65);
  roundBox(ctx, x + 16, y + 36, w - 32, 16, 8, 'rgba(255,255,255,0.14)');
  const barGrad = ctx.createLinearGradient(x + 16, 0, x + w - 16, 0);
  barGrad.addColorStop(0, '#58c98b');
  barGrad.addColorStop(0.6, '#f2c14e');
  barGrad.addColorStop(1, '#eb5e3f');
  roundBox(ctx, x + 16, y + 36, Math.max(8, (w - 32) * pwr), 16, 8, barGrad);
}

function drawStrikeCallout(ctx, g) {
  const x = clamp(g.cast.x - 72, 24, VIEW.width - 170);
  const y = 212;
  roundBox(ctx, x, y, 144, 42, 10, '#d93829', '#ffe184', 2.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('BITE! STRIKE!', x + 72, y + 22);
  ctx.textAlign = 'left';
}

function drawTensionPanel(ctx, g) {
  const f = g.fight;
  const x = VIEW.width - 332;
  const y = 84;
  const w = 316;
  const h = 114;
  const pct = clamp(f.tension, 0, 1);
  const danger = pct >= 0.78;
  const critical = pct > 0.85;
  const pulse = critical ? 0.55 + 0.45 * Math.abs(Math.sin(g.t * 7.5)) : 1;
  roundBox(
    ctx,
    x,
    y,
    w,
    h,
    12,
    'rgba(13, 22, 32, 0.90)',
    critical ? `rgba(255, 72, 54, ${pulse.toFixed(3)})` : danger ? '#ff5742' : 'rgba(220, 238, 244, 0.35)',
    critical ? 3.2 : danger ? 2.5 : 1.5,
  );

  ctx.fillStyle = '#f8f2df';
  ctx.font = `800 18px ${FONT}`;
  ctx.fillText(`${f.entry.name.toUpperCase()}  (${f.entry.weightKg.toFixed(1)} kg)`, x + 16, y + 24);
  ctx.fillStyle = danger ? '#ff7c68' : '#ffd56b';
  ctx.font = `800 13px ${FONT}`;
  const stateLabel = f.state === 'run' ? 'RUNNING \u2014 EASE OFF!' : f.state === 'leap' ? 'BREACHING!' : f.state === 'sulk' ? 'HOLDING DEEP' : 'TIRING \u2014 REEL IN!';
  ctx.fillText(stateLabel, x + 16, y + 46);

  // Tension bar (green -> amber -> red)
  const bx = x + 16;
  const by = y + 60;
  const bw = w - 32;
  roundBox(ctx, bx, by, bw, 22, 9, 'rgba(255,255,255,0.14)');
  const tg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  tg.addColorStop(0, '#46c786');
  tg.addColorStop(0.55, '#f4c145');
  tg.addColorStop(0.84, '#f05a38');
  tg.addColorStop(1, '#ff2626');
  roundBox(ctx, bx, by, Math.max(10, bw * pct), 22, 9, tg);
  if (critical) {
    ctx.save();
    roundBox(ctx, bx - 3, by - 3, bw + 6, 28, 11, null, `rgba(255, 62, 46, ${(pulse * 0.58).toFixed(3)})`, 3.5);
    roundBox(ctx, bx - 1, by - 1, bw + 2, 24, 10, null, `rgba(255, 228, 132, ${pulse.toFixed(3)})`, 2.2);
    ctx.restore();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 13px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`TENSION ${Math.round(pct * 100)}%`, bx + bw - 8, by + 12);

  // Stamina bar
  const stam = clamp(f.stamina / f.maxStamina, 0, 1);
  roundBox(ctx, bx, y + 90, bw, 10, 5, 'rgba(255,255,255,0.12)');
  roundBox(ctx, bx, y + 90, Math.max(6, bw * stam), 10, 5, '#6ec3e8');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a8cad8';
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText('FISH STAMINA', bx, y + 107);
}

function drawCatchCard(ctx, g) {
  const c = g.lastCatch;
  // Main landed-fish showcase card (left-centre, above water) + day catch ledger on right
  const cx = 290;
  const cy = 96;
  const cw = 490;
  const ch = 424;
  roundBox(ctx, cx, cy, cw, ch, 16, 'rgba(13, 26, 36, 0.94)', '#f2c14e', 2.8);

  ctx.fillStyle = '#ffd56b';
  ctx.font = `800 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(c.isBest ? 'NEW SPECIES BEST \u2022 FISH LANDED' : 'FISH LANDED', cx + cw / 2, cy + 28);

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText(c.name.toUpperCase(), cx + cw / 2, cy + 68);

  // Showcase plaque for the held-up fish
  roundBox(ctx, cx + 28, cy + 92, cw - 56, 174, 12, 'rgba(30, 62, 78, 0.72)', 'rgba(200, 232, 240, 0.25)', 1.5);
  drawFish(ctx, c.species, cx + cw / 2, cy + 179, 320, 1, -0.05, 0.3, 1);

  // Big metrics: weight, length, value
  const stats = [
    { label: 'WEIGHT', val: `${c.weightKg.toFixed(2)} kg`, col: '#ffffff' },
    { label: 'LENGTH', val: `${c.lenCm} cm`, col: '#d8ecf2' },
    { label: 'VALUE', val: `+${c.value}c`, col: '#ffd56b' },
  ];
  for (let i = 0; i < stats.length; i++) {
    const sx = cx + 28 + i * 148;
    roundBox(ctx, sx, cy + 282, 138, 64, 10, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = '#9fc0cc';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText(stats[i].label, sx + 69, cy + 301);
    ctx.fillStyle = stats[i].col;
    ctx.font = `800 22px ${MONO}`;
    ctx.fillText(stats[i].val, sx + 69, cy + 329);
  }

  // Quota ticking strip inside card
  const qFrac = clamp(g.catchKg / g.quotaKg, 0, 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d3e5ec';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillText(`DAILY QUOTA: ${g.catchKg.toFixed(2)} / ${g.quotaKg} kg${g.quotaPaid ? '  (BONUS PAID!)' : ''}`, cx + 28, cy + 370);
  roundBox(ctx, cx + 28, cy + 384, cw - 56, 18, 9, 'rgba(255,255,255,0.14)');
  roundBox(ctx, cx + 28, cy + 384, Math.max(12, (cw - 56) * qFrac), 18, 9, g.quotaPaid ? '#6be28a' : '#f2b84b');

  // Catch ledger panel on the right showing today's counted fish
  const lx = 804;
  const ly = 96;
  const lw = 448;
  const lh = 424;
  roundBox(ctx, lx, ly, lw, lh, 16, 'rgba(13, 26, 36, 0.94)', 'rgba(180, 218, 228, 0.45)', 2);
  ctx.fillStyle = '#f8f0dc';
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(`CATCH LEDGER (${g.ledger.length})`, lx + 22, ly + 32);
  ctx.fillStyle = '#ffd56b';
  ctx.font = `700 14px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`TOTAL ${g.catchKg.toFixed(2)} kg \u2022 ${dayWorth(g)}c`, lx + lw - 22, ly + 32);
  ctx.textAlign = 'left';

  const recent = g.ledger.slice(-6).reverse();
  for (let i = 0; i < recent.length; i++) {
    const item = recent[i];
    const ry = ly + 56 + i * 58;
    const isLatest = item === c;
    roundBox(ctx, lx + 16, ry, lw - 32, 50, 8, isLatest ? 'rgba(242, 193, 78, 0.22)' : 'rgba(255,255,255,0.06)', isLatest ? '#f2c14e' : null, 1.5);
    drawFish(ctx, item.species, lx + 56, ry + 25, 50, 1, 0, 0, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(item.name, lx + 96, ry + 18);
    ctx.fillStyle = '#a9c6d1';
    ctx.font = `600 13px ${MONO}`;
    ctx.fillText(`${item.weightKg.toFixed(2)} kg  \u2022  ${item.lenCm} cm  \u2022  ${formatHour(item.hour)}`, lx + 96, ry + 37);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd56b';
    ctx.font = `800 17px ${MONO}`;
    ctx.fillText(`${item.value}c`, lx + lw - 28, ry + 26);
    ctx.textAlign = 'left';
  }
}

function drawMarketOverlay(ctx, g, hits) {
  // Dim backdrop so market & ledger stand out crisply
  ctx.fillStyle = 'rgba(7, 15, 22, 0.62)';
  ctx.fillRect(0, 74, VIEW.width, VIEW.height - 74);

  const px = 44;
  const py = 86;
  const pw = VIEW.width - 88;
  const ph = 594;
  roundBox(ctx, px, py, pw, ph, 16, 'rgba(14, 25, 35, 0.96)', 'rgba(235, 206, 138, 0.55)', 2.4);

  // Header
  ctx.fillStyle = '#f8f0dc';
  ctx.font = `900 28px ${FONT}`;
  ctx.fillText('LAKESIDE MARKET & TACKLE SHOP', px + 26, py + 36);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd56b';
  ctx.font = `900 26px ${MONO}`;
  ctx.fillText(`PURSE: ${g.coins}c`, px + pw - 26, py + 36);
  ctx.textAlign = 'left';

  // Left half: Day's Catch Ledger & Sell Counter
  const lx = px + 24;
  const ly = py + 72;
  const lw = 540;
  const lh = ph - 96;
  roundBox(ctx, lx, ly, lw, lh, 12, 'rgba(24, 42, 56, 0.72)', 'rgba(180, 214, 224, 0.28)', 1.5);

  const unsold = unsoldCatches(g);
  const netCoins = unsoldValue(g);
  const soldCount = g.ledger.length - unsold.length;
  ctx.fillStyle = '#eef6f8';
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText(`TODAY'S CATCH LEDGER (${g.ledger.length} fish)`, lx + 18, ly + 26);
  ctx.fillStyle = '#a8c6d2';
  ctx.font = `700 14px ${MONO}`;
  ctx.fillText(`${g.catchKg.toFixed(2)} kg landed  \u2022  Sold: ${soldCount}  \u2022  Day Worth: ${dayWorth(g)}c`, lx + 18, ly + 49);

  const list = g.ledger.slice(-6).reverse();
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const ry = ly + 70 + i * 58;
    roundBox(ctx, lx + 14, ry, lw - 28, 50, 8, item.sold ? 'rgba(92, 198, 132, 0.14)' : 'rgba(255,255,255,0.07)');
    drawFish(ctx, item.species, lx + 50, ry + 25, 48, 1, 0, 0, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 16px ${FONT}`;
    ctx.fillText(item.name, lx + 86, ry + 18);
    ctx.fillStyle = '#a7c4d0';
    ctx.font = `600 13px ${MONO}`;
    ctx.fillText(`${item.weightKg.toFixed(2)} kg  \u2022  ${item.lenCm} cm  \u2022  ${formatHour(item.hour)}`, lx + 86, ry + 37);
    ctx.textAlign = 'right';
    ctx.fillStyle = item.sold ? '#7de39c' : '#ffd56b';
    ctx.font = `800 16px ${MONO}`;
    ctx.fillText(item.sold ? `SOLD +${item.value}c` : `${item.value}c`, lx + lw - 24, ry + 26);
    ctx.textAlign = 'left';
  }

  // Sell button at bottom of ledger column
  const sbx = lx + 16;
  const sby = ly + lh - 62;
  const sbw = lw - 32;
  const sbh = 48;
  roundBox(ctx, sbx, sby, sbw, sbh, 10, netCoins > 0 ? '#e3a533' : '#2b4752', '#ffe59c', 1.8);
  ctx.fillStyle = netCoins > 0 ? '#141f28' : '#b7d4dc';
  ctx.font = `900 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(netCoins > 0 ? `SELL KEEPNET (+${netCoins}c)` : `ALL ${g.ledger.length} CATCHES SOLD \u2014 ${g.dayEarned}c EARNED`, sbx + sbw / 2, sby + sbh / 2 + 1);
  hits.push({ id: 'sellAll', x: sbx, y: sby, w: sbw, h: sbh });
  ctx.textAlign = 'left';

  // Right half: Tackle Shop with category tabs & items with prices
  const rx = lx + lw + 22;
  const ry = ly;
  const rw = pw - lw - 70;
  const rh = lh;
  roundBox(ctx, rx, ry, rw, rh, 12, 'rgba(24, 42, 56, 0.72)', 'rgba(180, 214, 224, 0.28)', 1.5);

  const gearTabs = SHOP_TABS.filter((t) => t.id !== 'sell');
  const activeTab = g.shopTab === 'sell' ? 'rod' : g.shopTab;
  const tw = (rw - 36) / gearTabs.length;
  for (let i = 0; i < gearTabs.length; i++) {
    const tab = gearTabs[i];
    const tx = rx + 12 + i * (tw + 4);
    const ty = ry + 12;
    const active = tab.id === activeTab;
    roundBox(ctx, tx, ty, tw, 38, 8, active ? '#f2c14e' : 'rgba(255,255,255,0.08)');
    ctx.fillStyle = active ? '#13202a' : '#dceaf0';
    ctx.font = `800 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(tab.label.toUpperCase(), tx + tw / 2, ty + 20);
    hits.push({ id: `tab:${tab.id}`, x: tx, y: ty, w: tw, h: 38 });
  }
  ctx.textAlign = 'left';

  const items = catalogFor(activeTab);
  const owned = g.owned[activeTab] ?? [];
  const equipped = g.gear[activeTab];
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const iy = ry + 66 + i * 86;
    const isEq = equipped === i;
    const isOwned = owned.includes(i);
    const canBuy = !isOwned && g.coins >= it.price;
    roundBox(ctx, rx + 14, iy, rw - 28, 76, 10, isEq ? 'rgba(107, 226, 138, 0.16)' : 'rgba(255,255,255,0.07)', isEq ? '#6be28a' : canBuy ? 'rgba(242, 193, 78, 0.65)' : 'rgba(255,255,255,0.14)', 1.6);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 18px ${FONT}`;
    ctx.fillText(it.name, rx + 28, iy + 24);
    ctx.fillStyle = '#adc8d4';
    ctx.font = `600 13px ${FONT}`;
    const desc = it.note ?? `Attracts: ${Object.keys(it.draw ?? {}).join(', ')}`;
    ctx.fillText(desc, rx + 28, iy + 50);

    // Price / status badge
    const bx = rx + rw - 144;
    const by = iy + 18;
    const bw = 114;
    const bh = 40;
    const badgeFill = isEq ? '#2d7a4c' : isOwned ? '#2b586e' : canBuy ? '#e3a533' : '#2a353e';
    roundBox(ctx, bx, by, bw, bh, 8, badgeFill);
    ctx.fillStyle = canBuy ? '#14202a' : '#f4f8fa';
    ctx.font = `800 15px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(isEq ? 'EQUIPPED' : isOwned ? 'EQUIP' : `${it.price}c`, bx + bw / 2, by + 21);
    hits.push({ id: `buy:${activeTab}:${i}`, x: bx, y: by, w: bw, h: bh });
    ctx.textAlign = 'left';
  }
}

function drawDaySummary(ctx, g, hits) {
  ctx.fillStyle = 'rgba(7, 15, 22, 0.72)';
  ctx.fillRect(0, 74, VIEW.width, VIEW.height - 74);

  const px = 220;
  const py = 104;
  const pw = VIEW.width - 440;
  const ph = 520;
  roundBox(ctx, px, py, pw, ph, 16, 'rgba(13, 25, 36, 0.96)', '#f2c14e', 2.6);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd56b';
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText(`DUSK ON THE DROWNED LAKE \u2022 DAY ${g.day} COMPLETE`, px + pw / 2, py + 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText(`DAY WORTH: ${dayWorth(g)} COINS`, px + pw / 2, py + 76);

  const best = bestOfDay(g);
  roundBox(ctx, px + 34, py + 106, pw - 68, 210, 12, 'rgba(26, 52, 68, 0.76)', 'rgba(242, 193, 78, 0.45)', 1.5);
  ctx.fillStyle = '#b4d0dc';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText('BEST OF THE DAY', px + pw / 2, py + 130);
  if (best) {
    drawFish(ctx, best.species, px + pw / 2, py + 206, 260, 1, -0.04, 0.2, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(`${best.name} \u2014 ${best.weightKg.toFixed(2)} kg \u2022 ${best.lenCm} cm \u2022 ${best.value}c`, px + pw / 2, py + 292);
  } else {
    ctx.fillStyle = '#d3e3ea';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('No fish landed today \u2014 dawn brings fresh water.', px + pw / 2, py + 216);
  }

  ctx.fillStyle = '#d7e7ee';
  ctx.font = `700 17px ${MONO}`;
  ctx.fillText(`Caught: ${g.ledger.length} fish   |   Weight: ${g.catchKg.toFixed(2)} / ${g.quotaKg} kg   |   Quota Bonus: ${g.quotaPaid ? `+${QUOTA.bonus}c` : '0c'}`, px + pw / 2, py + 362);

  const bx = px + pw / 2 - 140;
  const by = py + ph - 82;
  roundBox(ctx, bx, by, 280, 52, 10, '#e3a533', '#ffe8a4', 2);
  ctx.fillStyle = '#14202a';
  ctx.font = `900 18px ${FONT}`;
  ctx.fillText('FISH NEXT DAWN [SPACE]', px + pw / 2, by + 27);
  hits.push({ id: 'nextDay', x: bx, y: by, w: 280, h: 52 });
  ctx.textAlign = 'left';
}

function drawNoticeRibbon(ctx, g) {
  const cols = { info: '#132432', good: '#173b2c', bite: '#6e2319', bad: '#511c20' };
  const border = { info: '#88b8ca', good: '#6be28a', bite: '#ffd56b', bad: '#ff7a66' };
  // Sit cleanly to the right of the ON THE LAKE panel so the two never overlap
  const leftEdge = 542;
  const rightEdge = VIEW.width - 16;
  const avail = rightEdge - leftEdge;
  const w = Math.min(avail, Math.max(300, g.msg.text.length * 8.1 + 36));
  const x = leftEdge + (avail - w) * 0.5;
  const y = VIEW.height - 46;
  roundBox(ctx, x, y, w, 34, 9, cols[g.msg.kind] ?? cols.info, border[g.msg.kind] ?? border.info, 1.5);
  ctx.fillStyle = '#f8f4e8';
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(g.msg.text, x + w * 0.5, y + 18);
  ctx.textAlign = 'left';
}
