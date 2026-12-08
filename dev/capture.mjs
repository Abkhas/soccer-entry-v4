// Capture the four staged screenshots via Chrome DevTools Protocol.
// Launches the cached Playwright headless shell (Hatch Chromium cannot load
// localhost in this VM) with --remote-debugging-port, serves game/ with
// serve.ts, navigates to each ?shot= URL, and writes a PNG per shot.
// Usage: node dev/capture.mjs [--twice]  (twice = capture every shot two
// times and compare sha256, proving byte-determinism)
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const CDP_PORT = 9333;
const GAME_PORT = 8080;
const twice = process.argv.includes('--twice');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function getPageTarget() {
  for (let i = 0; i < 30; i++) {
    try {
      const list = await (await fetch(`http://localhost:${CDP_PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('no CDP page target after 15s');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const waiters = [];
    const send = (method, params = {}) => new Promise((res, rej) => {
      const i = ++id;
      pending.set(i, { res, rej });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
      } else if (m.method === 'Page.loadEventFired') {
        waiters.splice(0).forEach((f) => f());
      }
    };
    ws.onerror = (e) => reject(new Error('ws error: ' + e.message));
    ws.onopen = () => resolve({ send, waitLoad: () => new Promise((r) => waiters.push(r)) });
  });
}

const server = spawn('node', ['serve.ts', '--port', String(GAME_PORT)], { cwd: root, stdio: 'ignore' });
const chrome = spawn(SHELL, [
  `--remote-debugging-port=${CDP_PORT}`, '--no-sandbox', '--disable-gpu',
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const results = [];
try {
  await sleep(1500);
  const target = await getPageTarget();
  const { send, waitLoad } = await connect(target.webSocketDebuggerUrl);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  for (const shot of shots) {
    const url = `http://localhost:${GAME_PORT}/${shot.query}`;
    const hashes = [];
    const rounds = twice ? 2 : 1;
    for (let r = 0; r < rounds; r++) {
      const loaded = waitLoad();
      await send('Page.navigate', { url: 'about:blank' });
      await sleep(400);
      const loaded2 = waitLoad();
      await send('Page.navigate', { url });
      await Promise.race([loaded2, sleep(8000)]);
      await sleep(1800); // let the staged frame render + settle
      const errors = await send('Runtime.evaluate', { expression: 'window.__shot || "none"', returnByValue: true });
      const png = await send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(png.data, 'base64');
      const out = join(root, 'screenshots', shot.name);
      writeFileSync(out, buf);
      hashes.push(sha256(buf));
      console.log(`${shot.name} round ${r + 1}: ${buf.length} bytes sha256 ${hashes[r].slice(0, 12)} shot=${errors.result?.value}`);
    }
    const det = hashes.length < 2 ? 'n/a' : (hashes[0] === hashes[1] ? 'IDENTICAL' : 'DIFFERS');
    results.push({ name: shot.name, bytes: readFileSync(join(root, 'screenshots', shot.name)).length, sha256: hashes[0], determinism: det });
    console.log(`${shot.name}: determinism ${det}`);
  }
} finally {
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
}
console.log(JSON.stringify(results, null, 2));
