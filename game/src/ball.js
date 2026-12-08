// The ball: physics on the court plane (x, z) plus elevation (h, metres),
// a ground shadow that separates as the ball rises, a motion trail at
// speed, and a height readout while it is up. Boards on the long sides
// bounce the ball back; the end lines decide goals and restarts.
import { COURT, courtToScreen, PX_M } from './court.js';
import { clamp } from './util.js';

export const BALL_R = 7;
const GRAVITY = 22; // m/s^2 in game units

export function createBall() {
  return { x: 20, z: 10, h: 0, vx: 0, vz: 0, vh: 0, trail: [], rolling: true, lastTouch: 'home' };
}

export function resetBall(ball, x, z) {
  ball.x = x; ball.z = z; ball.h = 0;
  ball.vx = 0; ball.vz = 0; ball.vh = 0;
  ball.trail = [];
}

export function kickBall(ball, tx, tz, power, lift = 0) {
  // power: 0..1. Aim at (tx, tz); lift adds elevation (a rising shot).
  const d = Math.hypot(tx - ball.x, tz - ball.z) || 1;
  const speed = 6 + power * 22; // m/s
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vz = ((tz - ball.z) / d) * speed;
  ball.vh = lift * (4 + power * 7);
  ball.rolling = false;
}

// Returns 'goal-home' | 'goal-away' | 'out-left' | 'out-right' | 'out-top' | 'out-bottom' | null
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;
  ball.vh -= GRAVITY * dt;
  ball.h += ball.vh * dt;
  if (ball.h <= 0) {
    ball.h = 0;
    if (Math.abs(ball.vh) > 2) ball.vh = -ball.vh * 0.45; // bounce
    else { ball.vh = 0; ball.rolling = true; }
  }
  // Friction / rolling drag.
  const drag = ball.rolling ? 0.55 : 0.12;
  ball.vx *= Math.max(0, 1 - drag * dt);
  ball.vz *= Math.max(0, 1 - drag * dt);
  if (Math.abs(ball.vx) < 0.15 && Math.abs(ball.vz) < 0.15 && ball.h === 0) {
    ball.vx = 0; ball.vz = 0;
  }
  // Trail (screen-space, for the motion streak).
  const p = courtToScreen(ball.x, ball.z);
  ball.trail.push({ x: p.x, y: p.y - ball.h * 34 });
  if (ball.trail.length > 14) ball.trail.shift();
  // Boards on the long sides: bounce back with damping.
  if (ball.z < 0.3) { ball.z = 0.3; ball.vz = Math.abs(ball.vz) * 0.7; }
  if (ball.z > COURT.wid - 0.3) { ball.z = COURT.wid - 0.3; ball.vz = -Math.abs(ball.vz) * 0.7; }
  // End lines.
  if (ball.x < 0) {
    if (ball.z > COURT.goalZ0 && ball.z < COURT.goalZ1 && ball.h < 2.4) return 'goal-away';
    return 'out-left';
  }
  if (ball.x > COURT.len) {
    if (ball.z > COURT.goalZ0 && ball.z < COURT.goalZ1 && ball.h < 2.4) return 'goal-home';
    return 'out-right';
  }
  return null;
}

export function drawBall(ctx, ball) {
  const p = courtToScreen(ball.x, ball.z);
  const y = p.y - ball.h * 34;
  // Ground shadow: separates from the ball as it rises, shrinks with height.
  const shadowScale = clamp(1 - ball.h * 0.12, 0.45, 1);
  ctx.fillStyle = 'rgba(20,20,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 4, BALL_R * 1.4 * shadowScale, BALL_R * 0.55 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail at speed.
  const speed = Math.hypot(ball.vx, ball.vz);
  if (speed > 8 && ball.trail.length > 2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const n = ball.trail.length;
    const start = Math.max(0, n - 8);
    ctx.moveTo(ball.trail[start].x, ball.trail[start].y);
    ctx.lineTo(ball.trail[n - 1].x, ball.trail[n - 1].y);
    ctx.stroke();
  }
  // Ball: white with dark patches, black outline — reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(p.x, y, BALL_R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.beginPath(); ctx.arc(p.x - 2, y - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 3, y + 2.5, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 1, y - 3.5, 1.5, 0, Math.PI * 2); ctx.fill();
  // Height readout while the ball is up.
  if (ball.h > 0.6) {
    ctx.font = 'bold 13px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111111';
    ctx.fillText(`H ${ball.h.toFixed(1)}m`, p.x, y - 14);
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(`H ${ball.h.toFixed(1)}m`, p.x - 1, y - 15);
  }
}
