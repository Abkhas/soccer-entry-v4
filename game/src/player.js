// Players: upright figures on the court plane, drawn big enough to count
// at a glance (5 vs 5). Each carries a number, a stamina bar, and a role.
// Movement is speed-limited by stamina; a drained player is slower and
// misplaces passes.
import { courtToScreen, depthScale, COURT } from './court.js';
import { clamp } from './util.js';

export const TEAMS = {
  home: { name: 'KILNWORKS', short: 'KIL', color: '#e85d04', trim: '#ffffff', dark: '#7a2e00' },
  away: { name: 'NORTHLIGHT', short: 'NOR', color: '#1b2a6b', trim: '#ffd60a', dark: '#0d1538' },
};

// Roster: invented names only. GK + DF + 2 wings + pivot, plus 2 bench.
export function createRoster() {
  const mk = (team, role, num, name, x, z) => ({
    team, role, num, name, x, z, vx: 0, vz: 0,
    stamina: 96, onCourt: true, bench: false,
    pressing: false, runPhase: (num * 1.3 + (team === 'away' ? 2 : 0)) % 6, dive: 0, airborne: 0, celebrate: 0,
  });
  const home = [
    mk('home', 'GK', 1, 'FENN', 2.5, 10),
    mk('home', 'DF', 4, 'MARLOW', 11, 10),
    mk('home', 'WG', 7, 'KETTLE', 17, 4.5),
    mk('home', 'WG', 9, 'SORREL', 17, 15.5),
    mk('home', 'PV', 10, 'DRAY', 26, 10),
  ];
  const away = [
    mk('away', 'GK', 1, 'HALDANE', 37.5, 10),
    mk('away', 'DF', 5, 'VOSS', 29, 10),
    mk('away', 'WG', 7, 'LARKIN', 23, 4.5),
    mk('away', 'WG', 11, 'ODELL', 23, 15.5),
    mk('away', 'PV', 9, 'ISKRA', 14, 10),
  ];
  const benchHome = [
    { ...mk('home', 'WG', 6, 'COBB', 6, 21.5), onCourt: false, bench: true, stamina: 100 },
    { ...mk('home', 'DF', 8, 'PELL', 9, 21.5), onCourt: false, bench: true, stamina: 100 },
  ];
  const benchAway = [
    { ...mk('away', 'WG', 6, 'SABLE', 31, 21.5), onCourt: false, bench: true, stamina: 100 },
    { ...mk('away', 'DF', 3, 'ROOK', 34, 21.5), onCourt: false, bench: true, stamina: 100 },
  ];
  return [...home, ...away, ...benchHome, ...benchAway];
}

export function playerSpeed(p) {
  // Base 6.2 m/s; drained players lose up to 40%.
  return 6.2 * (0.6 + 0.4 * (p.stamina / 100));
}

export function movePlayer(p, dx, dz, dt) {
  const len = Math.hypot(dx, dz) || 1;
  const sp = playerSpeed(p);
  p.x = clamp(p.x + (dx / len) * sp * dt, 0.5, COURT.len - 0.5);
  p.z = clamp(p.z + (dz / len) * sp * dt, 0.5, COURT.wid - 0.5);
  p.runPhase += dt * 10 * (sp / 6.2);
}

export function drawPlayer(ctx, p, opts = {}) {
  const team = TEAMS[p.team];
  const s = courtToScreen(p.x, p.z);
  const scale = depthScale(p.z);
  const H = 62 * scale; // figure height
  const y = s.y;
  const diving = p.dive > 0;
  const air = p.airborne > 0;
  ctx.save();
  if (diving) { ctx.translate(s.x, y - H * 0.45); ctx.rotate(p.team === 'home' ? 1.25 : -1.25); ctx.translate(-s.x, -(y - H * 0.45)); }
  if (air) ctx.translate(0, -p.airborne * 46);
  if (p.overhead) { ctx.translate(s.x, y - H * 0.5); ctx.rotate(-0.7); ctx.translate(-s.x, -(y - H * 0.5)); }
  // Shadow.
  ctx.fillStyle = 'rgba(20,20,20,0.30)';
  ctx.beginPath();
  ctx.ellipse(s.x, y + 3, 13 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs (run cycle).
  const swing = Math.sin(p.runPhase) * 7 * scale;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 5 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s.x, y - H * 0.45); ctx.lineTo(s.x - 4 * scale + swing, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x, y - H * 0.45); ctx.lineTo(s.x + 4 * scale - swing, y); ctx.stroke();
  // Body: shirt with trim, shorts.
  ctx.fillStyle = team.color;
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 1.5;
  const bw = 13 * scale;
  ctx.beginPath();
  ctx.roundRect(s.x - bw / 2, y - H * 0.82, bw, H * 0.42, 4 * scale);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = team.dark;
  ctx.fillRect(s.x - bw / 2, y - H * 0.42, bw, H * 0.14);
  // Arms.
  ctx.strokeStyle = team.color;
  ctx.lineWidth = 4 * scale;
  ctx.beginPath(); ctx.moveTo(s.x - bw / 2, y - H * 0.75); ctx.lineTo(s.x - bw / 2 - 7 * scale, y - H * 0.5 + swing * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x + bw / 2, y - H * 0.75); ctx.lineTo(s.x + bw / 2 + 7 * scale, y - H * 0.5 - swing * 0.5); ctx.stroke();
  // Head + hair.
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(s.x, y - H * 0.9, 7.5 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.arc(s.x, y - H * 0.9 - 2 * scale, 7 * scale, Math.PI, 0); ctx.fill();
  // Shirt number, big and readable.
  ctx.fillStyle = team.trim;
  ctx.font = `bold ${Math.round(13 * scale)}px Arial`;
  ctx.textAlign = 'center';
  ctx.fillText(String(p.num), s.x, y - H * 0.52);
  ctx.restore();
  // Name tag (small, under the figure) — only for on-court players.
  if (opts.names && p.onCourt) {
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,20,40,0.75)';
    const w = ctx.measureText(p.name).width + 8;
    ctx.fillRect(s.x - w / 2, y + 6, w, 13);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(p.name, s.x, y + 16);
  }
  // Controlled-player ring.
  if (opts.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(s.x, y + 3, 20 * scale, 7 * scale, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(s.x, y - H - 12); ctx.lineTo(s.x - 6, y - H - 22); ctx.lineTo(s.x + 6, y - H - 22);
    ctx.closePath(); ctx.fill();
  }
  // Pressing ring + tag below the figure, so it never collides with the
  // pass-power meter or the stamina bar above a nearby player.
  if (p.pressing) {
    ctx.strokeStyle = '#ff2e2e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(s.x, y + 3, 24 * scale, 9 * scale, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2e2e';
    ctx.fillText('PRESSING', s.x, y + 30);
  }
  // Stamina bar above the figure.
  if (opts.stamina && p.onCourt) {
    const bw2 = 34 * scale;
    const bx = s.x - bw2 / 2;
    const by = y - H - 10;
    ctx.fillStyle = 'rgba(10,20,40,0.7)';
    ctx.fillRect(bx - 1, by - 1, bw2 + 2, 7);
    ctx.fillStyle = p.stamina > 60 ? '#37d67a' : p.stamina > 35 ? '#ffd60a' : '#ff4d4d';
    ctx.fillRect(bx, by, bw2 * (p.stamina / 100), 5);
  }
}
