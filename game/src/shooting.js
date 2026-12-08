// Shooting: hold X to charge shot power, release to shoot toward the aim
// (mouse, or the far corner by default). The ball rises — elevation shown
// by the shadow separating and an H readout — and the keeper gets one save
// roll per shot, better when the shot is weak or central. An overhead kick
// is the cover moment: a high, spectacular attempt from a cross.
import { kickBall } from './ball.js';
import { COURT, courtToScreen } from './court.js';
import { clamp } from './util.js';

export function createShotState() {
  return { charging: false, power: 0, overhead: false };
}

export function chargeShot(S, dt) {
  const ss = S.shotState;
  if (!ss.charging) return;
  ss.power = Math.min(1, ss.power + dt * 1.4);
}

export function aimGoal(S, shooter) {
  // Default aim: the far corner of the goal the shooter attacks.
  const dir = shooter.team === 'home' ? 1 : -1;
  const goalX = dir === 1 ? COURT.len : 0;
  const farZ = S.aim && S.aim.z > 10 ? COURT.goalZ0 + 0.4 : COURT.goalZ1 - 0.4;
  return { x: goalX, z: S.aim ? clamp(S.aim.z, COURT.goalZ0 + 0.3, COURT.goalZ1 - 0.3) : farZ };
}

export function releaseShot(S) {
  const ss = S.shotState;
  const shooter = S.carrier;
  if (!shooter) { ss.charging = false; ss.power = 0; return; }
  const aim = aimGoal(S, shooter);
  const lift = ss.overhead ? 0.9 : 0.25 + ss.power * 0.55;
  kickBall(S.ball, aim.x, aim.z, 0.35 + ss.power * 0.65, lift);
  S.ball.lastTouch = shooter.team;
  S.lastKicker = shooter;
  S.freeBallT = 0.6;
  S.stats.shots[shooter.team]++;
  S.stats.shotMap.push({ x: shooter.x, z: shooter.z, team: shooter.team, goal: false });
  S.stats.shots[shooter.team + 'Last'] = shooter;
  S.pendingShot = { shooter, power: ss.power, overhead: ss.overhead };
  ss.charging = false; ss.power = 0; ss.overhead = false;
}

// The keeper's save roll, made once when the ball reaches the goal line.
export function keeperSaveRoll(S, keeper) {
  const shot = S.pendingShot;
  if (!shot) return false;
  // Base save chance 0.42; weaker/central shots are easier; a diving keeper
  // covers more; an overhead kick from close is harder to read.
  let chance = 0.42 + (1 - shot.power) * 0.25 - (shot.power * 0.12);
  if (keeper.dive > 0) chance += 0.10;
  if (shot.overhead) chance -= 0.12;
  if (S.ball.h > 2.0) chance -= 0.08; // top corner
  return S.rng() < clamp(chance, 0.08, 0.8);
}

export function drawShotMeter(ctx, S) {
  const ss = S.shotState;
  if (!ss.charging || !S.carrier) return;
  const p = courtToScreen(S.carrier.x, S.carrier.z);
  const px = p.x, py = p.y;
  const w = 72, h = 9;
  ctx.fillStyle = 'rgba(10,20,40,0.75)';
  ctx.fillRect(px - w / 2 - 1, py - 92, w + 2, h + 2);
  ctx.fillStyle = ss.power > 0.8 ? '#ff4d4d' : ss.power > 0.5 ? '#ffd60a' : '#37d67a';
  ctx.fillRect(px - w / 2, py - 91, w * ss.power, h);
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(ss.overhead ? 'OVERHEAD KICK!' : `SHOT ${Math.round(ss.power * 100)}%`, px, py - 96);
}
