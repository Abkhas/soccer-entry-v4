// Rolling substitutions: the roster fork. Swap the most drained on-court
// outfield player for the freshest bench player WITHOUT stopping play —
// the choice changes which five are on the court and the team's shape.
// The subs board (on the proof panel and the touchline) shows the bench
// with stamina, and subs used.
import { mostDrained } from './stamina.js';

export function rollingSub(S, team) {
  const tired = mostDrained(S.players, team);
  const bench = S.players.filter((p) => p.team === team && p.bench && !p.onCourt);
  if (!tired || !bench.length) return null;
  const fresh = bench.reduce((a, b) => (a.stamina >= b.stamina ? a : b));
  if (fresh.stamina - tired.stamina < 15) return null; // not worth the swap
  // Swap places: the fresh player takes the tired one's spot on court.
  fresh.x = tired.x; fresh.z = tired.z;
  fresh.onCourt = true; fresh.bench = false;
  fresh.stamina = Math.max(fresh.stamina, 92);
  tired.onCourt = false; tired.bench = true;
  tired.x = team === 'home' ? 6 : 34; tired.z = 21.5;
  tired.stamina = Math.min(100, tired.stamina + 6); // bench rest
  S.stats.subsUsed[team]++;
  S.subEvents.push({ team, out: tired.name, in: fresh.name, clock: S.clock.seconds });
  return { out: tired, in: fresh };
}

export function drawSubsBoard(ctx, S, x, y, w) {
  // Touchline subs board: one line per team (bench names + stamina),
  // subs used. Short lines, so nothing overflows the board.
  ctx.fillStyle = 'rgba(10,25,45,0.88)';
  ctx.fillRect(x, y, w, 88);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x, y, w, 88);
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('ROLLING SUBS', x + 10, y + 17);
  ctx.font = '12px Arial';
  let ly = y + 36;
  for (const team of ['home', 'away']) {
    const bench = S.players.filter((p) => p.team === team && p.bench);
    ctx.fillStyle = team === 'home' ? '#ff8c42' : '#8fa3e8';
    ctx.fillText(`${team === 'home' ? 'KIL' : 'NOR'} ${S.stats.subsUsed[team]} USED: ` +
      bench.map((p) => `${p.name} ${Math.round(p.stamina)}`).join(' · '), x + 10, ly);
    ly += 19;
  }
  ctx.fillStyle = '#cfe0f0';
  ctx.font = '11px Arial';
  ctx.fillText('U — rolling sub, no stoppage', x + 10, ly);
}
