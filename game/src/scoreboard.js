// The scoreboard: always on screen, always consistent — team names, score,
// clock, half, fouls, scorers. The full-time scoreline is extra large and
// bold (120px bold gold digits) so it cannot be misread. The stamina strip
// and the controls bar live on the bottom edge.
import { TEAMS } from './player.js';
import { clockText, clockLabel } from './match_clock.js';
import { FOUL_LIMIT } from './fouls.js';

export function drawScoreboard(ctx, S) {
  const cx = 640;
  // Dark board, centred — taller, with a fouls strip along the bottom.
  ctx.fillStyle = 'rgba(8,18,36,0.92)';
  ctx.beginPath();
  ctx.roundRect(cx - 350, 8, 700, 78, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Team names + score.
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px Arial';
  ctx.fillStyle = '#ff8c42';
  ctx.fillText('KILNWORKS', cx - 190, 38);
  ctx.fillStyle = '#8fa3e8';
  ctx.fillText('NORTHLIGHT', cx + 190, 38);
  ctx.font = 'bold 40px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${S.score.h} – ${S.score.a}`, cx, 44);
  // Clock + half on a dark pill (readable on the bright sky).
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(cx - 58, 48, 116, 20, 10);
  ctx.fill();
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(clockText(S.clock), cx, 63);
  ctx.font = 'bold 11px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(clockLabel(S.clock), cx + 66, 62);
  // Fouls strip along the bottom of the board (inside it, clear of the
  // team names and the clock pill). At the limit the line turns red and
  // carries the 10 m warning on the same line.
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  const fH = S.fouls.h, fA = S.fouls.a;
  ctx.fillStyle = fH >= FOUL_LIMIT ? '#ff6b6b' : '#cfe0f0';
  ctx.fillText(fH >= FOUL_LIMIT ? `KILNWORKS FOULS ${fH} — NEXT FOUL = 10M PENALTY` : `KILNWORKS FOULS ${fH}`, 302, 79);
  ctx.textAlign = 'right';
  ctx.fillStyle = fA >= FOUL_LIMIT ? '#ff6b6b' : '#cfe0f0';
  ctx.fillText(fA >= FOUL_LIMIT ? `NEXT FOUL = 10M PENALTY — NORTHLIGHT FOULS ${fA}` : `NORTHLIGHT FOULS ${fA}`, 978, 79);
  // "THE VAULT CUP — FINAL" tag under the board.
  ctx.font = 'bold 11px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.textAlign = 'center';
  ctx.fillText('THE VAULT CUP — FINAL', cx, 100);
}

export function drawStaminaStrip(ctx, S) {
  // Per-player stamina strip along the bottom edge: named players, bars
  // with variation and numbers.
  const y = 640;
  ctx.fillStyle = 'rgba(8,18,36,0.88)';
  ctx.fillRect(40, y - 6, 1200, 40);
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('STAMINA', 52, y + 20);
  let x = 140;
  for (const p of S.players) {
    if (!p.onCourt || p.role === 'GK') continue;
    const team = TEAMS[p.team];
    ctx.fillStyle = team.color;
    ctx.fillRect(x, y + 6, 12, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Arial';
    ctx.fillText(`${p.name} ${Math.round(p.stamina)}`, x + 16, y + 16);
    const bw = 62;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(x + 16, y + 21, bw, 6);
    ctx.fillStyle = p.stamina > 60 ? '#37d67a' : p.stamina > 35 ? '#ffd60a' : '#ff4d4d';
    ctx.fillRect(x + 16, y + 21, bw * (p.stamina / 100), 6);
    x += 118;
  }
}

export function drawControlsBar(ctx) {
  ctx.fillStyle = 'rgba(8,18,36,0.88)';
  ctx.beginPath();
  ctx.roundRect(170, 682, 940, 30, 8);
  ctx.fill();
  ctx.font = '13px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WASD MOVE  ·  SPACE PASS (hold to charge)  ·  X SHOOT (hold to charge)  ·  SHIFT SPRINT  ·  Q SWITCH  ·  T PRESS  ·  U ROLLING SUB  ·  P PROOF  ·  MOUSE AIM', 640, 702);
}

export function drawFullTime(ctx, S) {
  // Full-time frame: scoreline in 120px bold gold digits, scorers listed,
  // crowd spiked. This is the proof the match ends.
  ctx.fillStyle = 'rgba(8,18,36,0.55)';
  ctx.fillRect(0, 150, 1280, 420);
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FULL TIME', 640, 240);
  ctx.font = 'bold 120px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 4;
  ctx.strokeText(`${S.score.h} – ${S.score.a}`, 640, 380);
  ctx.fillText(`${S.score.h} – ${S.score.a}`, 640, 380);
  ctx.font = 'bold 26px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KILNWORKS  vs  NORTHLIGHT', 640, 430);
  ctx.font = '18px Arial';
  ctx.fillStyle = '#cfe0f0';
  const scorers = S.scorers.map((g) => `${g.name} ${g.minute}′`).join('   ·   ');
  ctx.fillText(scorers || 'No goals', 640, 466);
  ctx.font = 'bold 20px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('KILNWORKS LIFT THE VAULT CUP', 640, 506);
}

export function drawGoalBanner(ctx, S) {
  if (!S.banner) return;
  const b = S.banner;
  ctx.save();
  ctx.globalAlpha = Math.min(1, b.t < 0.3 ? b.t / 0.3 : b.dur - b.t < 0.5 ? (b.dur - b.t) / 0.5 : 1);
  ctx.fillStyle = 'rgba(8,18,36,0.9)';
  ctx.beginPath();
  ctx.roundRect(340, 180, 600, 84, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(b.text, 640, 224);
  if (b.sub) {
    ctx.font = '16px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.sub, 640, 250);
  }
  ctx.restore();
}

export function drawDeadball(ctx, S) {
  if (S.phase !== 'deadball' || !S.restart) return;
  const r = S.restart;
  ctx.fillStyle = 'rgba(8,18,36,0.9)';
  ctx.beginPath();
  ctx.roundRect(490, 300, 300, 76, 10);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${r.kind.toUpperCase()} — ${(r.team === 'home' ? 'KILNWORKS' : 'NORTHLIGHT')}`, 640, 328);
  ctx.font = 'bold 30px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(r.t.toFixed(1) + 's', 640, 362);
  ctx.font = '13px Arial';
  ctx.fillStyle = '#cfe0f0';
  ctx.fillText('4-SECOND RESTART', 640, 380 - 8);
}
