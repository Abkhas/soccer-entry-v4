// KILNWORKS vs NORTHLIGHT — The Vault Cup Final. Boot, game loop, wiring.
// A 5-a-side futsal match: 2 x 20:00 halves, rolling subs, accumulated
// fouls -> 10 m penalty, 4-second restarts, fly keeper. Side-on, close
// broadcast view of The Vault Arena.
import { mulberry32, clamp, dist, fmtClock } from './util.js';
import { createClock, tickClock } from './match_clock.js';
import { COURT, courtToScreen, screenToCourt, drawArena } from './court.js';
import { createBall, resetBall, stepBall, drawBall, kickBall } from './ball.js';
import { createRoster, movePlayer, drawPlayer, TEAMS } from './player.js';
import { drainStamina, recoverStamina, halftimeRecovery } from './stamina.js';
import { stepAI, carrierOf, nearestToBall, attackDir } from './team_ai.js';
import { createPassState, chargePass, releasePass, resolvePass, drawPassLane, bestReceiver } from './passing.js';
import { createShotState, chargeShot, releaseShot, keeperSaveRoll, drawShotMeter } from './shooting.js';
import { rollingSub, drawSubsBoard } from './subs.js';
import { commitFoul, startPenalty, takePenalty, startRestart, FOUL_LIMIT } from './fouls.js';
import { createCrowd, crowdEvent, tickCrowd, drawCrowdMeter, drawConfetti, spawnConfetti } from './crowd.js';
import { drawScoreboard, drawStaminaStrip, drawControlsBar, drawFullTime, drawGoalBanner, drawDeadball } from './scoreboard.js';
import { createStats, drawProofPanel } from './stats.js';
import { createInput, down, wasPressed, endFrame } from './input.js';
import { sfx } from './audio.js';
import { applyStaged } from './staged.js';

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 1);
const FAST = params.get('fast') === '1';

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 720;
const ctx = canvas.getContext('2d');

function createState() {
  const S = {
    rng: mulberry32(SEED * 7919 + 13),
    clock: createClock(),
    ball: createBall(),
    players: createRoster(),
    stats: createStats(),
    crowd: createCrowd(),
    score: { h: 0, a: 0 },
    scorers: [],
    fouls: { h: 0, a: 0 },
    subEvents: [],
    flyKeeper: { home: false, away: false },
    phase: 'play', // play | goal | deadball | penalty10m | halftime | fulltime
    goalTimer: 0,
    restart: null,
    penalty: null,
    banner: null,
    captions: [],
    carrier: null,
    controlled: null,
    // After a kick, the kicker cannot re-take the ball for 0.6 s — without
    // this the ball is re-grabbed on the first frame (it starts at the
    // kicker's feet, below 1 m) and the shot/pass never leaves.
    lastKicker: null,
    freeBallT: 0,
    passState: createPassState(),
    shotState: createShotState(),
    pendingPass: null,
    pendingShot: null,
    aim: null,
    clickTarget: null,
    clickTargetT: 0,
    showProof: false,
    frozen: false, // staged shots freeze the LED scroll + crowd flashes
    pressGrace: 0,
    tackleCooldown: new Map(),
    overheadReady: false,
  };
  return S;
}

const S = createState();

function resetPositions(S, kickoffTeam = 'home') {
  // Diamond formation per half (attack direction flips at halftime).
  const dirH = attackDir(S, 'home');
  const spots = {
    home: { GK: [2.5, 10], DF: [11, 10], WG7: [17, 4.5], WG9: [17, 15.5], PV: [24, 10] },
    away: { GK: [37.5, 10], DF: [29, 10], WG7: [23, 4.5], WG11: [23, 15.5], PV: [16, 10] },
  };
  // Mirror the spots when a team attacks the other way.
  const place = (p) => {
    const key = p.role === 'WG' ? 'WG' + p.num : p.role;
    let [x, z] = spots[p.team][key] || spots[p.team].PV;
    if (p.team === 'home' && dirH === -1) x = 40 - x;
    if (p.team === 'away' && dirH === 1) x = 40 - x;
    p.x = x; p.z = z; p.pressing = false; p.dive = 0; p.airborne = 0;
  };
  for (const p of S.players) if (p.onCourt) place(p);
  resetBall(S.ball, 20, 10);
  S.ball.lastTouch = kickoffTeam;
  const pivot = S.players.find((p) => p.team === kickoffTeam && p.role === 'PV' && p.onCourt);
  if (pivot) { pivot.x = 19.2; pivot.z = 10; S.carrier = pivot; }
  S.controlled = nearestToBall(S, 'home') || pivot;
  S.pressGrace = 4; // no pressing straight off kick-off
  S.pendingPass = null; S.pendingShot = null;
}

function kickoff(S, team) {
  resetPositions(S, team);
  S.phase = 'play';
}

function onGoal(S, scoringTeam) {
  const shooter = S.pendingShot ? S.pendingShot.shooter : S.carrier;
  const minute = Math.floor(S.clock.seconds / 60);
  S.score[scoringTeam === 'home' ? 'h' : 'a']++;
  if (shooter) S.scorers.push({ name: shooter.name, minute });
  const lastDot = [...S.stats.shotMap].reverse().find((d) => d.team === scoringTeam);
  if (lastDot) lastDot.goal = true;
  S.stats.onTarget[scoringTeam]++;
  crowdEvent(S, 'goal');
  sfx.goal();
  // Freeze the ball in the net for the celebration — otherwise it rolls
  // off into the void behind the goal for the whole goal phase.
  S.ball.vx = 0; S.ball.vz = 0; S.ball.vh = 0; S.ball.h = 0;
  S.ball.x = scoringTeam === 'home' ? 40.6 : -0.6;
  S.ball.z = 10;
  S.banner = { text: 'GOAL!', sub: `${shooter ? shooter.name : ''} scores — ${S.score.h}–${S.score.a}`, t: 0, dur: 2.5 };
  S.phase = 'goal';
  S.goalTimer = 2.5;
  S.pendingShot = null;
  S.carrier = null;
}

function onSave(S, keeper) {
  S.stats.onTarget[S.ball.lastTouch === 'home' ? 'home' : 'away']++;
  crowdEvent(S, 'save');
  S.banner = { text: 'SAVED!', sub: `${keeper.name} at full stretch`, t: 0, dur: 1.8 };
  S.ball.vx = -S.ball.vx * 0.35;
  S.ball.vz = (S.rng() - 0.5) * 8;
  S.ball.x = clamp(S.ball.x, 1, 39);
  S.pendingShot = null;
}

function handleBallOut(S, result) {
  // Only a live-play ball can score or go out. During the 'goal'
  // celebration the ball sits dead in the net — without this guard the
  // same ball would re-trigger a goal every frame (and drift out of the
  // mouth into a corner) until the kickoff.
  if (S.phase !== 'play') return;
  if (result === 'goal-home' || result === 'goal-away') {
    const scoringTeam = result === 'goal-home' ? 'home' : 'away';
    const keeper = S.players.find((p) => p.team !== scoringTeam && p.role === 'GK' && p.onCourt);
    if (keeper && keeperSaveRoll(S, keeper)) { onSave(S, keeper); return; }
    onGoal(S, scoringTeam);
    return;
  }
  // Out behind a goal: corner for the attackers, clearance for the defenders.
  const leftSide = result === 'out-left';
  const defending = (leftSide && S.clock.half === 1) || (!leftSide && S.clock.half === 2) ? 'home' : 'away';
  const attacking = defending === 'home' ? 'away' : 'home';
  if (S.ball.lastTouch === attacking) {
    startRestart(S, 'clearance', defending);
  } else {
    startRestart(S, 'corner', attacking);
  }
}

function tryTackle(S, defender, dt) {
  // A pressing defender in contact with the carrier: win, foul, or nothing.
  // The cooldown is in REAL seconds — the match clock runs 15x, so a
  // game-time cooldown would fire every few frames and strip the ball
  // instantly. One attempt per 0.8 s of real time per defender.
  const carrier = S.carrier;
  if (!carrier || carrier.team === defender.team) return;
  if (dist(defender.x, defender.z, carrier.x, carrier.z) > 1.2) return;
  const remaining = S.tackleCooldown.get(defender.name) || 0;
  if (remaining > 0) return;
  S.tackleCooldown.set(defender.name, 0.8);
  const roll = S.rng();
  if (roll < 0.55) {
    // Won the ball.
    S.carrier = defender;
    S.ball.lastTouch = defender.team;
    S.ball.vx = 0; S.ball.vz = 0;
    if (defender.team === 'home') S.controlled = defender;
  } else if (roll < 0.8) {
    // Foul: pressing hard has a price.
    sfx.foul();
    crowdEvent(S, 'foul');
    const res = commitFoul(S, defender.team, defender);
    if (res === 'penalty') startPenalty(S);
    else {
      S.banner = { text: 'FOUL', sub: `${defender.name} — ${S.fouls[defender.team]} fouls`, t: 0, dur: 1.5 };
      startRestart(S, 'kickin', carrier.team);
    }
  }
}

function stepGame(S, dt) {
  tickClock(S.clock, dt, S.phase, FAST);
  if (S.clock.halftime && S.phase === 'play') {
    S.phase = 'halftime';
    halftimeRecovery(S.players);
    sfx.whistle(true);
    S.banner = { text: 'HALF TIME', sub: `KILNWORKS ${S.score.h} – ${S.score.a} NORTHLIGHT`, t: 0, dur: 0 };
  }
  if (S.clock.fulltime && S.phase !== 'fulltime') {
    S.phase = 'fulltime';
    sfx.whistle(true);
    spawnConfetti(S, 120);
    S.crowd.meter = 95;
  }
  if (S.banner) {
    S.banner.t += dt;
    if (S.banner.dur > 0 && S.banner.t > S.banner.dur) S.banner = null;
  }
  if (S.pressGrace > 0) S.pressGrace -= dt;
  if (S.freeBallT > 0) {
    S.freeBallT -= dt;
    if (S.freeBallT <= 0) S.lastKicker = null;
  }
  for (const [name, t] of S.tackleCooldown) {
    if (t > 0) S.tackleCooldown.set(name, Math.max(0, t - dt));
  }
  if (S.clickTargetT > 0) S.clickTargetT -= dt;

  // --- input (live play only) ---
  const input = S.input;
  if (S.phase === 'play' || S.phase === 'goal') {
    handleInput(S, input, dt);
  }
  if (S.phase === 'halftime' && (wasPressed(input, 'Enter') || wasPressed(input, 'Space') || input.mouse.clicked)) {
    S.clock.halftime = false;
    S.banner = null;
    kickoff(S, 'away');
  }
  if (S.phase === 'deadball' && S.restart) {
    S.restart.t -= dt;
    if (wasPressed(input, 'Space')) {
      // Take the restart early with a pass.
      S.carrier = S.controlled;
      S.passState.target = bestReceiver(S, S.controlled) || S.controlled;
      S.passState.power = 0.5;
      releasePass(S);
      S.phase = 'play';
      S.restart = null;
    } else if (S.restart.t <= 0) {
      S.phase = 'play';
      S.restart = null;
    }
  }
  if (S.phase === 'penalty10m' && S.penalty) {
    S.penalty.t = (S.penalty.t || 0) + dt;
    if (wasPressed(input, 'KeyX') || wasPressed(input, 'Space') || S.penalty.t > 3) {
      takePenalty(S);
    }
  }
  if (S.phase === 'goal') {
    S.goalTimer -= dt;
    if (S.goalTimer <= 0) {
      const conceding = S.score.h + S.score.a > 0 && S.banner ? null : null;
      void conceding;
      kickoff(S, S.score.h >= S.score.a ? 'away' : 'home');
    }
  }

  // --- AI + physics ---
  if (S.phase === 'play' || S.phase === 'goal') {
    stepAI(S, dt);
    // Tackles by pressing defenders (human + AI).
    for (const p of S.players) {
      if (p.pressing && p.onCourt && S.pressGrace <= 0) tryTackle(S, p, dt);
    }
    // Ball follows its carrier.
    if (S.carrier && S.ball.h < 0.5) {
      const dir = attackDir(S, S.carrier.team);
      S.ball.x = clamp(S.carrier.x + dir * 0.55, 0.5, 39.5);
      S.ball.z = S.carrier.z;
      S.ball.vx = 0; S.ball.vz = 0;
    }
    const out = stepBall(S.ball, dt);
    if (out) handleBallOut(S, out);
    // A loose ball is taken by the nearest player.
    if (!S.carrier && S.ball.h < 1.0) {
      const c = carrierOf(S);
      if (c) {
        S.carrier = c;
        S.ball.lastTouch = c.team;
        if (S.ball.h > 0.8) c.overheadReady = true;
        if (c.team === 'home') S.controlled = c;
      }
    }
    resolvePass(S, dt);
    // Possession time.
    if (S.ball.lastTouch) S.stats.poss[S.ball.lastTouch] += dt;
    chargePass(S, dt);
    chargeShot(S, dt);
    recoverStamina(S.players, dt, false);
  }
  tickCrowd(S, dt);
}

function handleInput(S, input, dt) {
  const c = S.controlled;
  if (!c) return;
  // Aim from the mouse.
  S.aim = screenToCourt(input.mouse.x, input.mouse.y);
  // Click a teammate to make them the pass receiver.
  if (input.mouse.clicked) {
    let best = null, bd = 34;
    for (const p of S.players) {
      if (p.team !== 'home' || !p.onCourt) continue;
      const s = courtToScreen(p.x, p.z);
      const d = Math.hypot(s.x - input.mouse.clickX, s.y - input.mouse.clickY);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) { S.clickTarget = best; S.clickTargetT = 1.5; }
  }
  const isCarrier = S.carrier === c;
  // Movement.
  let dx = 0, dz = 0;
  if (down(input, 'KeyA', 'ArrowLeft')) dx -= 1;
  if (down(input, 'KeyD', 'ArrowRight')) dx += 1;
  if (down(input, 'KeyW', 'ArrowUp')) dz -= 1;
  if (down(input, 'KeyS', 'ArrowDown')) dz += 1;
  if (dx || dz) {
    const sprint = down(input, 'ShiftLeft', 'ShiftRight');
    movePlayer(c, dx, dz, dt * (sprint ? 1.45 : 1));
    if (sprint) drainStamina(c, dt * 8);
  }
  // Switch player.
  if (wasPressed(input, 'KeyQ')) {
    const n = nearestToBall(S, 'home');
    if (n && n !== c) S.controlled = n;
  }
  // Rolling sub.
  if (wasPressed(input, 'KeyU')) rollingSub(S, 'home');
  // Proof panel.
  if (wasPressed(input, 'KeyP')) S.showProof = !S.showProof;
  // Press / tackle (hold T).
  c.pressing = down(input, 'KeyT') && !isCarrier;
  if (c.pressing) drainStamina(c, dt * 6);
  // Pass: hold Space to charge, release to pass.
  if (isCarrier) {
    if (wasPressed(input, 'Space')) {
      S.passState.charging = true;
      S.passState.power = 0;
      if (S.clickTarget && S.clickTargetT > 0) S.passState.target = S.clickTarget;
      sfx.unlock();
    }
    if (!down(input, 'Space') && S.passState.charging) {
      releasePass(S);
      S.carrier = null;
    }
    // Shoot: hold X to charge, release to shoot.
    if (wasPressed(input, 'KeyX')) {
      S.shotState.charging = true;
      S.shotState.power = 0;
      S.shotState.overhead = !!c.overheadReady;
    }
    if (!down(input, 'KeyX') && S.shotState.charging) {
      releaseShot(S);
      c.overheadReady = false;
      S.carrier = null;
      crowdEvent(S, 'shot');
      sfx.kick(S.shotState.power);
    }
  } else {
    S.passState.charging = false;
    S.shotState.charging = false;
  }
}

function render(S) {
  const rng = SHOT ? mulberry32(SEED * 7919 + 13) : Math.random;
  ctx.clearRect(0, 0, 1280, 720);
  drawArena(ctx, S, rng);
  // Players, far first.
  const onCourt = S.players.filter((p) => p.onCourt).sort((a, b) => a.z - b.z);
  for (const p of onCourt) {
    drawPlayer(ctx, p, { controlled: p === S.controlled, stamina: true, names: false });
  }
  drawBall(ctx, S.ball);
  drawPassLane(ctx, S);
  drawShotMeter(ctx, S);
  // Captions (staged cover).
  for (const cap of S.captions) {
    ctx.font = 'bold 17px Arial';
    ctx.textAlign = 'center';
    const w = ctx.measureText(cap.text).width + 22;
    ctx.fillStyle = 'rgba(8,18,36,0.9)';
    ctx.beginPath();
    ctx.roundRect(clamp(cap.x - w / 2, 8, 1272 - w), cap.y - 20, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = cap.color;
    ctx.fillText(cap.text, clamp(cap.x, 8 + w / 2, 1272 - w / 2), cap.y);
  }
  if (!S.showProof) {
    drawScoreboard(ctx, S);
    drawCrowdMeter(ctx, S, 1000, 8, 272);
    drawSubsBoard(ctx, S, 8, 8, 274);
    drawStaminaStrip(ctx, S);
    drawControlsBar(ctx);
  }
  drawConfetti(ctx, S);
  drawGoalBanner(ctx, S);
  drawDeadball(ctx, S);
  if (S.phase === 'penalty10m') {
    ctx.fillStyle = 'rgba(8,18,36,0.9)';
    ctx.beginPath(); ctx.roundRect(440, 300, 400, 76, 10); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px Arial';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('10M PENALTY', 640, 330);
    ctx.font = '15px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Press X to shoot — keeper only to beat', 640, 358);
  }
  if (S.phase === 'halftime') {
    ctx.fillStyle = 'rgba(8,18,36,0.6)';
    ctx.fillRect(0, 150, 1280, 300);
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HALF TIME', 640, 280);
    ctx.font = 'bold 30px Arial';
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(`KILNWORKS ${S.score.h} – ${S.score.a} NORTHLIGHT`, 640, 330);
    ctx.font = '18px Arial';
    ctx.fillStyle = '#cfe0f0';
    ctx.fillText('Press Enter for the second half — teams swap ends', 640, 368);
  }
  if (S.phase === 'fulltime') drawFullTime(ctx, S);
  if (S.showProof) drawProofPanel(ctx, S);
  // Live status for screen readers / playtest hooks.
  const status = document.getElementById('status');
  if (status) status.textContent = `KILNWORKS ${S.score.h}, NORTHLIGHT ${S.score.a}, ${fmtClock(S.clock.seconds)}`;
}

// ---- boot ----
S.input = createInput(canvas);
resetPositions(S, 'home');
if (SHOT) {
  applyStaged(S, SHOT);
  render(S);
  window.__shot = SHOT;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    stepGame(S, dt);
    render(S);
    endFrame(S.input);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Playtest hooks (read-only state for automation).
window.__game = S;
window.__state = () => ({
  phase: S.phase,
  score: { ...S.score },
  clock: S.clock.seconds,
  fouls: { ...S.fouls },
  carrier: S.carrier ? S.carrier.name : null,
  controlled: S.controlled ? S.controlled.name : null,
  ball: { x: S.ball.x, z: S.ball.z, h: S.ball.h },
  crowd: Math.round(S.crowd.meter),
});
