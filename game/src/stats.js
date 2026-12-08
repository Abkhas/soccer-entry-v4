// Stats: possession, passing, shots, shot map, fouls, subs — the proof
// panel that does the arithmetic on screen. Big numbers, sums that add up,
// and the pinch line the match turns on.
import { fmtClock, fmtLeft } from './util.js';
import { teamStamina } from './stamina.js';
import { TEAMS } from './player.js';
import { COURT, courtToScreen } from './court.js';
import { FOUL_LIMIT } from './fouls.js';

export function createStats() {
  return {
    poss: { home: 0, away: 0 }, // seconds of possession
    passes: { home: { att: 0, comp: 0 }, away: { att: 0, comp: 0 } },
    shots: { home: 0, away: 0 },
    onTarget: { home: 0, away: 0 },
    shotMap: [], // {x, z, team, goal}
    fouls: { home: 0, away: 0 },
    subsUsed: { home: 0, away: 0 },
    wallPasses: 0,
  };
}

export function possessionPct(S) {
  const h = S.stats.poss.home, a = S.stats.poss.away;
  const tot = h + a || 1;
  return { home: Math.round((h / tot) * 100), away: Math.round((a / tot) * 100) };
}

export function passPct(S, team) {
  const p = S.stats.passes[team];
  if (!p.att) return 0;
  return Math.round((p.comp / p.att) * 100);
}

export function drawProofPanel(ctx, S) {
  // Full-screen proof panel over a dimmed court.
  ctx.fillStyle = 'rgba(6,14,28,0.86)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('THE VAULT CUP — FINAL · PROOF', 640, 52);
  ctx.font = 'bold 18px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText(`KILNWORKS ${S.score.h} – ${S.score.a} NORTHLIGHT   ·   ${fmtClock(S.clock.seconds)} ${S.clock.half === 1 ? '1ST HALF' : '2ND HALF'}`, 640, 82);
  const poss = possessionPct(S);
  const rows = [
    ['POSSESSION', `${poss.home}%`, `${poss.away}%`],
    ['PASSES', `${S.stats.passes.home.comp}/${S.stats.passes.home.att} (${passPct(S, 'home')}%)`, `${S.stats.passes.away.comp}/${S.stats.passes.away.att} (${passPct(S, 'away')}%)`],
    ['SHOTS', String(S.stats.shots.home), String(S.stats.shots.away)],
    ['SHOTS ON TARGET', String(S.stats.onTarget.home), String(S.stats.onTarget.away)],
    ['STAMINA REMAINING', String(teamStamina(S.players, 'home')), String(teamStamina(S.players, 'away'))],
    ['FOULS', String(S.fouls.h), String(S.fouls.a)],
    ['SUBS USED', String(S.stats.subsUsed.home), String(S.stats.subsUsed.away)],
    ['WALL PASSES', String(S.stats.wallPasses), '—'],
  ];
  // Table.
  const x0 = 90, x1 = 640, x2 = 1000;
  let y = 130;
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = '#8fa3e8';
  ctx.fillText('NORTHLIGHT', x2, y);
  ctx.fillStyle = '#ff8c42';
  ctx.fillText('KILNWORKS', x1, y);
  ctx.fillStyle = '#cfe0f0';
  ctx.fillText('STAT', 210, y);
  y += 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath(); ctx.moveTo(90, y); ctx.lineTo(1190, y); ctx.stroke();
  y += 34;
  for (const [label, hv, av] of rows) {
    ctx.font = 'bold 15px Arial';
    ctx.fillStyle = '#cfe0f0';
    ctx.textAlign = 'left';
    ctx.fillText(label, 110, y);
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(hv, x1, y);
    ctx.fillText(av, x2, y);
    y += 42;
  }
  // Fouls warning under the table.
  y += 2;
  if (S.fouls.h >= FOUL_LIMIT || S.fouls.a >= FOUL_LIMIT) {
    ctx.font = 'bold 18px Arial';
    ctx.fillStyle = '#ff4d4d';
    const who = S.fouls.h >= FOUL_LIMIT ? 'KILNWORKS' : 'NORTHLIGHT';
    ctx.fillText(`${who} ON ${FOUL_LIMIT} FOULS — NEXT FOUL = 10M PENALTY`, 640, y);
    y += 28;
  }
  // Shot map on a mini-court.
  const mx = 90, my = y, mw = 420, mh = 96;
  ctx.fillStyle = '#eecfa0';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.beginPath(); ctx.moveTo(mx + mw / 2, my); ctx.lineTo(mx + mw / 2, my + mh); ctx.stroke();
  ctx.beginPath(); ctx.arc(mx + mw / 2, my + mh / 2, 18, 0, Math.PI * 2); ctx.stroke();
  for (const s of S.stats.shotMap) {
    const sx = mx + (s.x / COURT.len) * mw;
    const sy = my + (s.z / COURT.wid) * mh;
    ctx.fillStyle = s.team === 'home' ? '#e85d04' : '#1b2a6b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, s.goal ? 7 : 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.font = 'bold 12px Arial';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('SHOT MAP — every shot, orange KILNWORKS, navy NORTHLIGHT', mx, my + mh + 16);
  // Rolling-subs board.
  const sx = 560;
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Arial';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('ROLLING SUBS — BENCH', sx, my + 16);
  ctx.font = '14px Arial';
  let sy = my + 40;
  for (const team of ['home', 'away']) {
    const bench = S.players.filter((p) => p.team === team && p.bench);
    ctx.fillStyle = team === 'home' ? '#ff8c42' : '#8fa3e8';
    ctx.fillText(`${team === 'home' ? 'KILNWORKS' : 'NORTHLIGHT'} (${S.stats.subsUsed[team]} used): ` +
      bench.map((p) => `${p.name} ${Math.round(p.stamina)}`).join('  ·  '), sx, sy);
    sy += 24;
  }
  for (const ev of S.subEvents.slice(-2)) {
    ctx.fillStyle = '#cfe0f0';
    ctx.fillText(`↔ ${ev.in} ON for ${ev.out} — ${fmtClock(ev.clock)}`, sx, sy);
    sy += 22;
  }
  // Fly keeper line.
  if (S.flyKeeper.home || S.flyKeeper.away) {
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 14px Arial';
    ctx.fillText(`FLY KEEPER: ${(S.flyKeeper.home ? 'KILNWORKS ' : '')}${(S.flyKeeper.away ? 'NORTHLIGHT ' : '')}keeper up the court, chasing the game`, sx, sy);
    sy += 22;
  }
  // The pinch line.
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Arial';
  ctx.fillStyle = '#ffffff';
  const leader = S.score.h > S.score.a ? 'NORTHLIGHT' : S.score.h < S.score.a ? 'KILNWORKS' : null;
  const pinch = leader
    ? `${leader} NEED 1 GOAL — ${fmtLeft(S.clock.seconds)} LEFT · FOULS ${S.fouls.h}–${S.fouls.a}${S.fouls.h >= FOUL_LIMIT || S.fouls.a >= FOUL_LIMIT ? ' — NEXT FOUL = 10M PENALTY' : ''}`
    : `LEVEL AT ${S.score.h}–${S.score.a} — ${fmtLeft(S.clock.seconds)} LEFT · FOULS ${S.fouls.h}–${S.fouls.a}`;
  ctx.fillText(pinch, 640, 684);
  ctx.font = '13px Arial';
  ctx.fillStyle = '#cfe0f0';
  ctx.fillText('P — back to the match', 640, 706);
}
