// Passing: hold Space to charge pass power, release to pass toward the
// aim (mouse, or the best lane by default). A pass lane is drawn to the
// receiver; a wall pass off the boards is a visible option when the direct
// lane is blocked. Completion is tracked; a drained passer misplaces.
// A pass that reaches a teammate counts; an intercepted or loose pass does not.
import { kickBall } from './ball.js';
import { dist } from './util.js';
import { COURT, courtToScreen } from './court.js';

export function createPassState() {
  return { charging: false, power: 0, target: null, laneBlocked: false, wallOption: false };
}

export function bestReceiver(S, passer) {
  // The teammate furthest up the pitch in space, preferring the mouse side.
  const dir = passer.team === 'home' ? 1 : -1;
  let best = null, bs = -Infinity;
  for (const p of S.players) {
    if (p.team !== passer.team || p === passer || !p.onCourt || p.role === 'GK') continue;
    const forward = (p.x - passer.x) * dir;
    const d = dist(p.x, p.z, S.ball.x, S.ball.z);
    const score = forward * 2 - d * 0.5 + (p.stamina / 100) * 3;
    if (score > bs) { bs = score; best = p; }
  }
  return best;
}

export function laneBlocked(S, from, to) {
  // A defender within 1.5 m of the lane segment blocks the direct pass.
  for (const p of S.players) {
    if (p.team === from.team || !p.onCourt) continue;
    const ax = from.x, az = from.z, bx = to.x, bz = to.z;
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((p.x - ax) * dx + (p.z - az) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, pz = az + dz * t;
    if (dist(p.x, p.z, px, pz) < 1.5) return p;
  }
  return null;
}

export function chargePass(S, dt) {
  const ps = S.passState;
  if (!ps.charging) return;
  ps.power = Math.min(1, ps.power + dt * 1.6);
  const passer = S.carrier;
  if (!passer) { ps.charging = false; return; }
  ps.target = bestReceiver(S, passer);
  if (ps.target) {
    const blocker = laneBlocked(S, passer, ps.target);
    ps.laneBlocked = !!blocker;
    // Wall pass: bounce off the near board when the direct lane is blocked.
    ps.wallOption = ps.laneBlocked && Math.abs(ps.target.z - passer.z) > 3;
  }
}

export function releasePass(S) {
  const ps = S.passState;
  const passer = S.carrier;
  if (!passer || !ps.target) { ps.charging = false; ps.power = 0; return; }
  const target = ps.target;
  let tx = target.x, tz = target.z;
  // A drained passer misplaces: add error scaled by missing stamina.
  const err = (1 - passer.stamina / 100) * 2.2;
  tx += (S.rng() - 0.5) * err * 2;
  tz += (S.rng() - 0.5) * err * 2;
  // Wall pass: aim at the board point instead, the bounce carries it on.
  if (ps.wallOption) {
    const boardZ = passer.z < 10 ? 0.4 : 19.6;
    tx = target.x; tz = boardZ;
    S.stats.wallPasses = (S.stats.wallPasses || 0) + 1;
  }
  kickBall(S.ball, tx, tz, 0.25 + ps.power * 0.6, 0);
  S.ball.lastTouch = passer.team;
  S.lastKicker = passer;
  S.freeBallT = 0.6;
  S.stats.passes[passer.team].att++;
  S.stats.passes[passer.team].lastPasser = passer;
  S.pendingPass = { target, team: passer.team, t: 0 };
  ps.charging = false;
  ps.power = 0;
}

export function resolvePass(S, dt) {
  // A pass completes when the intended receiver (or any teammate) takes it.
  if (!S.pendingPass) return;
  const pp = S.pendingPass;
  pp.t += dt;
  const c = S.carrier;
  if (c && c.team === pp.team) {
    S.stats.passes[pp.team].comp++;
    S.pendingPass = null;
    return;
  }
  if (c && c.team !== pp.team) { S.pendingPass = null; return; } // intercepted
  if (pp.t > 2.5) S.pendingPass = null; // loose ball, pass failed
}

export function drawPassLane(ctx, S) {
  const ps = S.passState;
  if (!ps.charging || !ps.target || !S.carrier) return;
  const from = courtToScreen(S.carrier.x, S.carrier.z);
  const to = courtToScreen(ps.target.x, ps.target.z);
  ctx.save();
  ctx.strokeStyle = ps.laneBlocked ? 'rgba(255,80,80,0.9)' : 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
  // Receiver ring.
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(to.x, to.y, 16, 0, Math.PI * 2); ctx.stroke();
  // Power meter above the passer (high enough to clear the controlled
  // marker and any pressing tag on a nearby defender).
  const w = 64, h = 8;
  ctx.fillStyle = 'rgba(10,20,40,0.75)';
  ctx.fillRect(from.x - w / 2 - 1, from.y - 97, w + 2, h + 2);
  ctx.fillStyle = ps.power > 0.75 ? '#ff4d4d' : '#37d67a';
  ctx.fillRect(from.x - w / 2, from.y - 96, w * ps.power, h);
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`PASS ${Math.round(ps.power * 100)}%`, from.x, from.y - 101);
  if (ps.wallOption) {
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('WALL PASS — OFF THE BOARDS', from.x, from.y + 34);
  }
  ctx.restore();
}
