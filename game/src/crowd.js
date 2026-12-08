// The crowd: a noise meter driven by match events (rises on shots, spikes
// on goals, falls on dull passages) and a visible reaction — GOAL! banner,
// confetti, camera flashes in the stands. The crowd reacts to the ball
// crossing the line.
import { mulberry32 } from './util.js';

export function createCrowd() {
  return { meter: 42, confetti: [], banner: null };
}

export function crowdEvent(S, kind) {
  const c = S.crowd;
  if (kind === 'goal') c.meter = Math.min(100, c.meter + 38);
  else if (kind === 'shot') c.meter = Math.min(100, c.meter + 8);
  else if (kind === 'save') c.meter = Math.min(100, c.meter + 12);
  else if (kind === 'foul') c.meter = Math.min(100, c.meter + 4);
  spawnConfetti(S, kind === 'goal' ? 90 : 0);
}

export function tickCrowd(S, dt) {
  const c = S.crowd;
  // Slow decay toward a base level that depends on the match state.
  const base = S.phase === 'fulltime' ? 88 : S.score.h + S.score.a > 0 ? 52 : 42;
  c.meter += (base - c.meter) * dt * 0.08;
  for (const p of c.confetti) {
    p.y += p.vy * dt;
    p.x += Math.sin(p.y * 0.05 + p.seed) * 0.6;
    p.rot += p.vr * dt;
    p.life -= dt;
  }
  c.confetti = c.confetti.filter((p) => p.life > 0 && p.y < 720);
}

export function spawnConfetti(S, n) {
  const rng = mulberry32(1234 + Math.floor(S.clock.seconds));
  const colors = ['#ffd60a', '#e85d04', '#ffffff', '#1b2a6b', '#37d67a'];
  for (let i = 0; i < n; i++) {
    S.crowd.confetti.push({
      x: 100 + rng() * 1080, y: 120 + rng() * 80,
      vy: 40 + rng() * 60, rot: rng() * 6.28, vr: (rng() - 0.5) * 6,
      seed: rng() * 10, life: 3 + rng() * 2,
      color: colors[Math.floor(rng() * colors.length)],
      w: 5 + rng() * 5, h: 3 + rng() * 4,
    });
  }
}

export function drawCrowdMeter(ctx, S, x, y, w) {
  ctx.fillStyle = 'rgba(10,25,45,0.88)';
  ctx.fillRect(x, y, w, 44);
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('CROWD', x + 10, y + 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Arial';
  ctx.fillText(String(Math.round(S.crowd.meter)), x + 66, y + 17);
  // Meter bar with tick marks.
  const bx = x + 100, bw = w - 116;
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(bx, y + 8, bw, 10);
  const frac = S.crowd.meter / 100;
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#37d67a'); grad.addColorStop(0.6, '#ffd60a'); grad.addColorStop(1, '#ff4d4d');
  ctx.fillStyle = grad;
  ctx.fillRect(bx, y + 8, bw * frac, 10);
  ctx.fillStyle = '#cfe0f0';
  ctx.font = '11px Arial';
  ctx.fillText(S.crowd.meter > 80 ? 'THE VAULT IS ROARING' : S.crowd.meter > 55 ? 'Loud — the hall is with them' : 'Waiting for a spark', x + 10, y + 35);
}

export function drawConfetti(ctx, S) {
  for (const p of S.crowd.confetti) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}
