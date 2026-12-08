// Live playtest via Chrome DevTools Protocol (headless shell).
// Drives the real game with keyboard events and Runtime.evaluate probes.
// Checks: load with 0 page errors, movement carries the ball, charged pass,
// charged shot, a goal path, halftime + second half, full time, rolling
// sub, proof panel, fouls -> 10 m penalty -> penalty taken.
// Usage: node dev/playtest.mjs
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell`;
const CDP_PORT = 9334;
const GAME_PORT = 8081;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  if (ok) { pass++; console.log(`PASS ${name} ${detail}`); }
  else { fail++; console.log(`FAIL ${name} ${detail}`); }
}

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

const server = spawn('node', ['serve.ts', '--port', String(GAME_PORT)], { cwd: root, stdio: 'ignore' });
const chrome = spawn(SHELL, [
  `--remote-debugging-port=${CDP_PORT}`, '--no-sandbox', '--disable-gpu',
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

let errors = [];
try {
  await sleep(1500);
  const target = await getPageTarget();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const waiters = [];
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result);
    } else if (m.method === 'Page.loadEventFired') {
      waiters.splice(0).forEach((f) => f());
    } else if (m.method === 'Runtime.exceptionThrown') {
      errors.push('exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 300));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      errors.push('console.error: ' + JSON.stringify(m.params.args).slice(0, 300));
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  const waitLoad = () => new Promise((r) => waiters.push(r));
  const evl = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('evaluate failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result.value;
  };
  const key = async (type, code, keyName) => send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: 0 });
  const keyDown = (code, k) => key('keyDown', code, k);
  const keyUp = (code, k) => key('keyUp', code, k);
  const tap = async (code, k, holdMs = 80) => { await keyDown(code, k); await sleep(holdMs); await keyUp(code, k); };
  const nav = async (url) => {
    const l = waitLoad();
    await send('Page.navigate', { url });
    await Promise.race([l, sleep(8000)]);
    await sleep(1200);
  };

  // 1. Load the live game.
  await nav(`http://localhost:${GAME_PORT}/`);
  check('load: game boots', await evl('!!window.__game'), '');
  check('load: phase is play', (await evl('window.__state().phase')) === 'play');
  check('load: 0 page errors so far', errors.length === 0, errors.join(' | '));

  // 2. Movement carries the ball: hold D (right) for 1.2 s.
  const x0 = await evl('window.__state().ball.x');
  await keyDown('KeyD', 'd');
  await sleep(1200);
  await keyUp('KeyD', 'd');
  const x1 = await evl('window.__state().ball.x');
  check('move: WASD carries the ball', x1 > x0 + 1, `ball x ${x0.toFixed(1)} -> ${x1.toFixed(1)}`);

  // 3. Charged pass: hold Space 0.6 s, release; a pass must be attempted.
  const att0 = await evl('window.__game.stats.passes.home.att');
  await keyDown('Space', ' ');
  await sleep(600);
  await keyUp('Space', ' ');
  await sleep(800);
  const att1 = await evl('window.__game.stats.passes.home.att');
  check('pass: charged pass attempted', att1 > att0, `passes ${att0} -> ${att1}`);

  // 4. Charged shot: put the ball at the controlled player's feet first
  // (the previous pass may have been intercepted), then charge on the run
  // (hold D + X) so a pressing defender cannot strip it mid-charge.
  await evl(`(() => { const g = window.__game; const c = g.controlled; c.x = 25; c.z = 10; g.ball.x = 25.5; g.ball.z = 10; g.ball.vx = 0; g.ball.vz = 0; g.carrier = c; return true; })()`);
  const sh0 = await evl('window.__game.stats.shots.home');
  await keyDown('KeyD', 'd');
  await keyDown('KeyX', 'x');
  await sleep(800);
  await keyUp('KeyX', 'x');
  await keyUp('KeyD', 'd');
  await sleep(1200);
  const sh1 = await evl('window.__game.stats.shots.home');
  check('shoot: charged shot registers', sh1 > sh0, `shots ${sh0} -> ${sh1}`);

  // 5. Goal path: set up a close chance (carrier near the goal, defenders
  // cleared to the far side so they cannot close in during the short
  // charge), aim far corner with the mouse, full-power shot. Up to 5 attempts.
  let scored = false, saved = false;
  for (let a = 0; a < 5 && !scored; a++) {
    const s0 = await evl('window.__state().score');
    const shBefore = await evl('window.__game.stats.shots.home');
    await evl(`(() => { const g = window.__game; const c = g.controlled; c.x = 32; c.z = 10; g.ball.x = 32.5; g.ball.z = 10; g.ball.vx = 0; g.ball.vz = 0; g.carrier = c; for (const p of g.players) { if (p.team === 'away' && p.role !== 'GK' && p.onCourt) { p.x = 10 + Math.random() * 4; p.z = 4 + Math.random() * 12; } } return true; })()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1150, y: 380 });
    await keyDown('KeyX', 'x');
    await sleep(600);
    await keyUp('KeyX', 'x');
    await sleep(1500);
    const s1 = await evl('window.__state().score');
    const shAfter = await evl('window.__game.stats.shots.home');
    if (s1.h > s0.h) scored = true;
    const b = await evl('window.__game.banner ? window.__game.banner.text : ""');
    if (b === 'SAVED!') saved = true;
    console.log(`  goal attempt ${a + 1}: shots ${shBefore} -> ${shAfter}, banner=${b || 'none'}, score ${s0.h}-${s0.a} -> ${s1.h}-${s1.a}, phase=${await evl('window.__state().phase')}, ball=(${await evl('window.__state().ball.x')}, ${await evl('window.__state().ball.z')})`);
    await sleep(600);
  }
  check('goal: a full-power shot from close scores', scored, scored ? 'scored' : (saved ? 'saved (keeper works, retry scored none)' : 'no goal in 5 attempts'));

  // 6. Rolling sub: wait for live play, drain a player, press U.
  for (let i = 0; i < 20; i++) {
    if ((await evl('window.__state().phase')) === 'play') break;
    await sleep(500);
  }
  const sub0 = await evl('window.__game.stats.subsUsed.home');
  await evl(`(() => { const g = window.__game; const p = g.players.find(q => q.team === 'home' && q.onCourt && q.role !== 'GK'); p.stamina = 20; return true; })()`);
  await tap('KeyU', 'u');
  await sleep(400);
  const sub1 = await evl('window.__game.stats.subsUsed.home');
  check('subs: rolling sub swaps a drained player', sub1 > sub0, `subs used ${sub0} -> ${sub1}`);

  // 7. Proof panel toggles (retry once; the key press must land in a
  // live-play frame).
  for (let i = 0; i < 20; i++) {
    if ((await evl('window.__state().phase')) === 'play') break;
    await sleep(500);
  }
  let proofOpen = false;
  for (let i = 0; i < 2 && !proofOpen; i++) {
    await tap('KeyP', 'p');
    await sleep(500);
    proofOpen = await evl('window.__game.showProof') === true;
  }
  check('proof: P opens the proof panel', proofOpen, `phase=${await evl('window.__state().phase')}`);
  await tap('KeyP', 'p');
  await sleep(500);
  check('proof: P closes the proof panel', await evl('window.__game.showProof') === false);

  // 8. Fouls -> 10 m penalty: set 5 fouls, give the ball to an AWAY
  // carrier, then hold T with the controlled player glued to the carrier
  // (re-teleported every 150 ms so the carrier cannot run away) until OUR
  // 6th foul lands (or 20 s). The controlled player must be the tackler.
  await evl('window.__game.fouls.h = 5; window.__game.stats.fouls.home = 5;');
  let phase = '';
  await keyDown('KeyT', 't');
  const t0 = Date.now();
  while (Date.now() - t0 < 20000) {
    await evl(`(() => { const g = window.__game; if (g.phase !== 'play') return true; let away = g.players.find(p => p.team === 'away' && p.onCourt && p.role !== 'GK'); if (!away) return true; away.x = 20; away.z = 10; g.ball.x = 20.5; g.ball.z = 10; g.ball.vx = 0; g.ball.vz = 0; g.carrier = away; g.ball.lastTouch = 'away'; const c = g.controlled; c.x = 19.4; c.z = 10; return true; })()`);
    await sleep(150);
    phase = await evl('window.__state().phase');
    const fh = await evl('window.__game.fouls.h');
    if (phase === 'penalty10m' || fh >= 6) break;
  }
  await keyUp('KeyT', 't');
  check('fouls: 6th foul gives a 10 m penalty', phase === 'penalty10m', `phase=${phase}`);
  if (phase === 'penalty10m') {
    await tap('KeyX', 'x');
    await sleep(1500);
    const phase2 = await evl('window.__state().phase');
    check('penalty: taken, play resumes', phase2 === 'play' || phase2 === 'goal', `phase=${phase2}`);
  }

  // 9. Halftime + second half + full time on ?fast=1.
  await nav(`http://localhost:${GAME_PORT}/?fast=1`);
  let ph = '';
  for (let i = 0; i < 40 && ph !== 'halftime'; i++) { await sleep(500); ph = await evl('window.__state().phase'); }
  check('halftime: reached at 20:00', ph === 'halftime', `phase=${ph}`);
  if (ph === 'halftime') {
    await tap('Enter', 'Enter');
    await sleep(800);
    const ph2 = await evl('window.__state().phase');
    const half = await evl('window.__game.clock.half');
    check('halftime: Enter starts the second half', ph2 === 'play' && half === 2, `phase=${ph2} half=${half}`);
  }
  ph = '';
  for (let i = 0; i < 40 && ph !== 'fulltime'; i++) { await sleep(500); ph = await evl('window.__state().phase'); }
  check('fulltime: reached at 40:00', ph === 'fulltime', `phase=${ph}`);
  const finalScore = await evl('window.__state().score');
  console.log(`final score on fast run: KIL ${finalScore.h} - NOR ${finalScore.a}`);

  check('errors: 0 page errors across the whole run', errors.length === 0, errors.join(' | '));
  console.log(`\nPLAYTEST ${pass} passed, ${fail} failed`);
  process.exitCode = fail ? 1 : 0;
} finally {
  chrome.kill('SIGKILL');
  server.kill('SIGKILL');
}
