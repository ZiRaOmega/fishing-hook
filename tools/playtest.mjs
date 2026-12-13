// Scripted headless playthrough for Tidewater (Node 22 + Chromium CDP, zero dependencies).
// Proves the full loop in a real browser: cast -> bite -> strike -> reel with tension ->
// land a fish -> counted in ledger -> sell at market -> day's value updated, zero console errors.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME || '/usr/bin/chromium';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

class CdpClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.errors = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject, timer } = this.pending.get(msg.id);
        clearTimeout(timer);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const ex = msg.params?.exceptionDetails;
        this.errors.push(ex?.exception?.description || ex?.text || 'Runtime exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.errors.push(`console.error: ${txt}`);
      }
    });
  }

  send(method, params = {}, sessionId = undefined, timeoutMs = 15_000) {
    const id = this.nextId++;
    const payload = sessionId ? { id, method, params, sessionId } : { id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify(payload));
    });
  }
}

async function waitForUrl(url, tries = 80) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {
      // retry
    }
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function openSocket(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.addEventListener('open', () => resolve(ws), { once: true });
    ws.addEventListener('error', (err) => reject(err), { once: true });
  });
}

const PLAYTEST_EXPR = `(async () => {
  const { createBotInput } = await import('./src/bot.js');
  const { dayWorth } = await import('./src/catch.js');
  const api = window.__tidewater;
  if (!api) throw new Error('window.__tidewater missing');
  const g = api.state;
  const startCoins = g.coins;
  const startLedger = g.ledger.length;

  const bot = createBotInput({ power: 0.56, maxTension: 0.78, minTension: 0.34, dismissCatch: false });
  const stages = { cast: false, waited: false, bit: false, fought: false, landed: false };
  let peakTension = 0;
  let minFightTension = 1;

  for (let tick = 0; tick < 3600; tick++) {
    api.step(bot, 1);
    if (g.mode === 'fly') stages.cast = true;
    if (g.mode === 'wait') stages.waited = true;
    if (g.mode === 'wait' && g.bite && g.bite.phase === 'take') stages.bit = true;
    if (g.mode === 'fight' && g.fight) {
      stages.fought = true;
      peakTension = Math.max(peakTension, g.fight.tension);
      minFightTension = Math.min(minFightTension, g.fight.tension);
    }
    if (g.mode === 'catch' && g.ledger.length > startLedger) {
      stages.landed = true;
      break;
    }
  }

  if (!stages.cast || !stages.bit || !stages.fought || !stages.landed) {
    throw new Error('Playthrough incomplete: ' + JSON.stringify(stages));
  }

  const caught = g.ledger[g.ledger.length - 1];
  // Dismiss catch card, open market, sell keepnet
  g.mode = 'idle';
  api.toggleShop();
  const soldCoins = api.sellAll();
  const worth = dayWorth(g);

  return {
    ok: true,
    stages,
    caught: { species: caught.species, name: caught.name, weightKg: caught.weightKg, lenCm: caught.lenCm, value: caught.value },
    ledgerCount: g.ledger.length,
    peakTension: Math.round(peakTension * 100) / 100,
    minFightTension: Math.round(minFightTension * 100) / 100,
    coinsBefore: startCoins,
    soldCoins,
    coinsAfter: g.coins,
    dayWorth: worth,
    pageErrors: window.__shotErrors ?? [],
  };
})()`;

async function main() {
  const httpPort = await freePort();
  const cdpPort = await freePort();
  const profile = mkdtempSync(join(tmpdir(), 'tidewater-playtest-'));

  const server = spawn(process.execPath, [join(ROOT, 'serve.ts'), '--port', String(httpPort)], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  const browser = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      '--window-size=1280,720',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-dev-shm-usage',
      '--no-sandbox',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  try {
    await waitForUrl(`http://127.0.0.1:${httpPort}/index.html`);
    const verRes = await waitForUrl(`http://127.0.0.1:${cdpPort}/json/version`);
    const { webSocketDebuggerUrl } = await verRes.json();
    const ws = await openSocket(webSocketDebuggerUrl);
    const cdp = new CdpClient(ws);

    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/index.html?seed=7` }, sessionId);

    for (let i = 0; i < 80; i++) {
      const check = await cdp.send(
        'Runtime.evaluate',
        { expression: 'Boolean(window.__tidewater)', returnByValue: true },
        sessionId,
      );
      if (check.result?.value) break;
      await sleep(75);
    }

    const evalRes = await cdp.send(
      'Runtime.evaluate',
      { expression: PLAYTEST_EXPR, awaitPromise: true, returnByValue: true },
      sessionId,
      25_000,
    );
    if (evalRes.exceptionDetails) {
      throw new Error(evalRes.exceptionDetails.exception?.description || evalRes.exceptionDetails.text);
    }
    const summary = evalRes.result.value;
    summary.consoleErrors = cdp.errors;

    const valid =
      summary.ok &&
      summary.ledgerCount >= 1 &&
      summary.soldCoins > 0 &&
      summary.coinsAfter === summary.coinsBefore + summary.soldCoins &&
      summary.dayWorth >= summary.soldCoins &&
      summary.peakTension > 0.3 &&
      summary.consoleErrors.length === 0 &&
      summary.pageErrors.length === 0;

    console.log(JSON.stringify(summary, null, 2));
    try {
      await cdp.send('Browser.close');
    } catch {
      // ignore
    }
    ws.close();
    if (!valid) process.exitCode = 1;
  } finally {
    server.kill('SIGTERM');
    browser.kill('SIGTERM');
    await sleep(150);
    rmSync(profile, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
