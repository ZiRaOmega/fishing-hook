// Headless Chromium screenshot capture for Tidewater (Node 22, standard library only).
// Boots serve.ts on a free local port, drives Chromium over raw CDP WebSocket, waits for
// window.__shotReady on each scene in shots.json, caps JPEG size <= 190 KiB, and fails on errors.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME || '/usr/bin/chromium';
const WIDTH = 1280;
const HEIGHT = 720;
const TARGET_MAX_BYTES = 190_000;
const HARD_MAX_BYTES = 262_144;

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
    this.consoleErrors = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject, timer } = this.pending.get(msg.id);
        clearTimeout(timer);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        const ex = msg.params?.exceptionDetails;
        this.consoleErrors.push(ex?.exception?.description || ex?.text || 'Runtime exception');
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        this.consoleErrors.push(`console.error: ${txt}`);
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
      // server not listening yet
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

async function main() {
  const shots = JSON.parse(readFileSync(join(ROOT, 'shots.json'), 'utf8'));
  const outDir = join(ROOT, 'screenshots');
  mkdirSync(outDir, { recursive: true });

  const httpPort = await freePort();
  const cdpPort = await freePort();
  const profile = mkdtempSync(join(tmpdir(), 'tidewater-cdp-'));

  const server = spawn(process.execPath, [join(ROOT, 'serve.ts'), '--port', String(httpPort)], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  const browser = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      `--window-size=${WIDTH},${HEIGHT}`,
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-dev-shm-usage',
      '--no-sandbox',
      `--user-data-dir=${profile}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let failed = 0;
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
    await cdp.send(
      'Emulation.setDeviceMetricsOverride',
      { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false },
      sessionId,
    );

    for (const shot of shots) {
      cdp.consoleErrors = [];
      const url = `http://127.0.0.1:${httpPort}/index.html${shot.query}`;
      await cdp.send('Page.navigate', { url }, sessionId);

      let ready = false;
      for (let i = 0; i < 150; i++) {
        const res = await cdp.send(
          'Runtime.evaluate',
          { expression: 'window.__shotReady === true', returnByValue: true },
          sessionId,
        );
        if (res.result?.value === true) {
          ready = true;
          break;
        }
        await sleep(80);
      }

      const errEval = await cdp.send(
        'Runtime.evaluate',
        { expression: 'Array.isArray(window.__shotErrors) ? window.__shotErrors : []', returnByValue: true },
        sessionId,
      );
      const pageErrors = [...cdp.consoleErrors, ...(errEval.result?.value ?? [])];

      let quality = 90;
      let buf = null;
      while (quality >= 56) {
        const cap = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality }, sessionId);
        buf = Buffer.from(cap.data, 'base64');
        if (buf.length <= TARGET_MAX_BYTES) break;
        quality -= 4;
      }

      const outPath = join(outDir, shot.name);
      writeFileSync(outPath, buf);
      const ok = ready && buf.length <= HARD_MAX_BYTES && pageErrors.length === 0;
      console.log(`${ok ? 'OK' : 'FAIL'} ${shot.name}: ${buf.length} bytes (q=${quality}, ready=${ready}, errors=${pageErrors.length})`);
      if (!ok) {
        if (pageErrors.length) console.error('  errors:', pageErrors);
        failed += 1;
      }
    }

    try {
      await cdp.send('Browser.close');
    } catch {
      // ignore if socket closed
    }
    ws.close();
  } finally {
    server.kill('SIGTERM');
    browser.kill('SIGTERM');
    await sleep(150);
    rmSync(profile, { recursive: true, force: true });
  }

  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
