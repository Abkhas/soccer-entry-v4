// Debug: one forced shot, sample state every 200 ms for 4 s.
import { spawn } from 'node:child_process';
const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('node', ['serve.ts', '--port', '8082'], { cwd: '/home/hatch/workspace/soccer-entry-v4', stdio: 'ignore' });
const chrome = spawn(SHELL, ['--remote-debugging-port=9335', '--no-sandbox', '--disable-gpu', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
try {
  await sleep(1500);
  const list = await (await fetch('http://localhost:9335/json/list')).json();
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pending = new Map(); const waiters = [];
  const send = (m, p = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else if (m.method === 'Page.loadEventFired') waiters.splice(0).forEach((f) => f()); };
  await send('Page.enable'); await send('Runtime.enable');
  const waitLoad = () => new Promise((r) => waiters.push(r));
  const evl = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result.value;
  const l = waitLoad();
  await send('Page.navigate', { url: 'http://localhost:8082/' });
  await Promise.race([l, sleep(8000)]); await sleep(1200);
  await evl(`(() => { const g = window.__game; const c = g.controlled; c.x = 32; c.z = 10; g.ball.x = 32.5; g.ball.z = 10; g.ball.vx = 0; g.ball.vz = 0; g.carrier = c; for (const p of g.players) { if (p.team === 'away' && p.role !== 'GK' && p.onCourt) { p.x = 10; p.z = 4; } } return true; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1150, y: 380 });
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'KeyX', key: 'x' });
  await sleep(600);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyX', key: 'x' });
  for (let i = 0; i < 20; i++) {
    const s = await evl(`JSON.stringify({ t: ${i * 200}, score: window.__state().score, phase: window.__state().phase, ball: { x: +window.__state().ball.x.toFixed(1), z: +window.__state().ball.z.toFixed(1), h: +window.__state().ball.h.toFixed(2) }, banner: window.__game.banner ? window.__game.banner.text : null, carrier: window.__state().carrier, shots: window.__game.stats.shots.home })`);
    console.log(s);
    await sleep(200);
  }
} finally { chrome.kill('SIGKILL'); server.kill('SIGKILL'); }
