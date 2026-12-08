// The Vault Arena: a bright indoor hall. Light maple court with futsal
// markings, LED perimeter boards, a crowd wall behind glass on both long
// sides, high windows with a dockside skyline behind one end, bright LED
// floods. The court is a clean rectangle — no foreshortening — so both
// goals stay fully readable in the side-on view.
import { clamp } from './util.js';

// Court in metres: 40 long (x), 20 wide (z). Screen mapping is fixed.
export const COURT = {
  x0: 70, x1: 1210, top: 332, bot: 608, // court rectangle on the 1280x720 canvas
  len: 40, wid: 20,
  goalZ0: 8.5, goalZ1: 11.5, // goal mouth, 3 m wide, centred on z = 10
};
// Pixels per metre along the length.
export const PX_M = (COURT.x1 - COURT.x0) / COURT.len;

export function courtToScreen(x, z) {
  const sx = COURT.x0 + (x / COURT.len) * (COURT.x1 - COURT.x0);
  const sy = COURT.top + (z / COURT.wid) * (COURT.bot - COURT.top);
  return { x: sx, y: sy };
}
export function screenToCourt(sx, sy) {
  return {
    x: clamp(((sx - COURT.x0) / (COURT.x1 - COURT.x0)) * COURT.len, 0, COURT.len),
    z: clamp(((sy - COURT.top) / (COURT.bot - COURT.top)) * COURT.wid, 0, COURT.wid),
  };
}
export function depthScale(z) { return 0.8 + 0.2 * (z / COURT.wid); }

const LED_TEXTS = ['VAULT CUP', 'KILNWORKS FORGE', 'NORTHLIGHT HARBOUR', 'THE VAULT ARENA', 'FUTSAL LIVE', 'DOCK 7 ROASTERS'];

function drawSkyline(ctx, rng) {
  // High windows along the top with a dockside skyline behind the left end.
  ctx.fillStyle = '#bfe0f2';
  ctx.fillRect(0, 0, 1280, 96);
  ctx.fillStyle = '#8fb8d8';
  for (let i = 0; i < 9; i++) {
    const wx = 30 + i * 138;
    ctx.fillRect(wx, 14, 96, 62);
    ctx.fillStyle = '#d7ecf8';
    ctx.fillRect(wx + 6, 20, 84, 50);
    ctx.fillStyle = '#8fb8d8';
  }
  // Dockside skyline strip: cranes, masts, warehouse roofs, seen through the windows.
  ctx.fillStyle = '#5d7d99';
  ctx.fillRect(60, 52, 130, 24);
  ctx.fillRect(210, 44, 26, 32);
  ctx.fillRect(238, 58, 60, 18);
  ctx.fillRect(330, 48, 18, 28);
  ctx.fillRect(360, 60, 90, 16);
  ctx.fillStyle = '#42586e';
  ctx.fillRect(120, 30, 6, 46); // crane mast
  ctx.fillRect(120, 30, 52, 5);
  ctx.fillRect(400, 36, 5, 40);
  ctx.fillRect(400, 36, 44, 4);
  // Arena name on the fascia under the windows (light text on a dark band,
  // so it reads against the bright sky and the dark stands alike).
  ctx.fillStyle = '#16324e';
  ctx.fillRect(0, 96, 1280, 62);
  ctx.fillStyle = '#e8f2fa';
  ctx.font = 'bold 26px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('T H E   V A U L T   A R E N A', 640, 128);
  ctx.font = 'bold 13px Arial';
  ctx.fillStyle = '#9db8d2';
  ctx.fillText('D O C K S I D E  ·  H A R B O U R  T O W N', 640, 148);
}

function drawCrowd(ctx, rng, excitement) {
  // A wall of faces behind glass, close enough to read at thumbnail.
  // Two stands: far side (above the court) and near side (below the court,
  // only a sliver, so the HUD strip stays clean).
  const rows = 5;
  const cols = 46;
  for (let r = 0; r < rows; r++) {
    const y = 168 + r * 24;
    for (let c = 0; c < cols; c++) {
      const x = 14 + c * 27.5;
      const v = rng();
      const skin = ['#f2c9a0', '#e8b184', '#c98d5f', '#8a5a34', '#f7d7b5'][Math.floor(v * 5)];
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      // shirt / hair: a coloured cap of crowd colour
      const shirt = ['#e85d04', '#1b2a6b', '#f4d35e', '#2a9d8f', '#e63946', '#ffffff', '#3a6ea5'][Math.floor(rng() * 7)];
      ctx.fillStyle = shirt;
      ctx.fillRect(x - 9, y + 5, 18, 12);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - 8, y - 8, 16, 5);
      // camera flashes when the crowd is excited
      if (excitement > 70 && rng() < 0.06) {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
  }
  // Glass glare over the stand.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(0, 158, 1280, 122);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(180, 158); ctx.lineTo(300, 158); ctx.lineTo(200, 280); ctx.lineTo(120, 280);
  ctx.closePath(); ctx.fill();
}

function drawLedBoards(ctx, t) {
  // LED perimeter boards between the stands and the court. The scroll is
  // frozen on staged shots so no sponsor text is cut off at the edge.
  ctx.fillStyle = '#0e1a2e';
  ctx.fillRect(40, 292, 1200, 34);
  ctx.save();
  ctx.beginPath(); ctx.rect(40, 292, 1200, 34); ctx.clip();
  const colors = ['#ffd60a', '#ffffff', '#ff6b35', '#4cc9f0'];
  const offset = (t * 30) % 195;
  for (let i = 0; i < LED_TEXTS.length; i++) {
    const x = 50 + i * 195 - offset;
    ctx.fillStyle = colors[i % colors.length];
    ctx.font = 'bold 17px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(LED_TEXTS[i], x, 315);
  }
  ctx.restore();
  // Floodlight glow strips.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(120, 152, 90, 5);
  ctx.fillRect(1070, 152, 90, 5);
}

function drawCourtFloor(ctx) {
  // Light maple floor with sheen and futsal markings.
  const g = ctx.createLinearGradient(0, COURT.top, 0, COURT.bot);
  g.addColorStop(0, '#e8c890');
  g.addColorStop(0.5, '#eecfa0');
  g.addColorStop(1, '#dcb57e');
  ctx.fillStyle = g;
  ctx.fillRect(COURT.x0, COURT.top, COURT.x1 - COURT.x0, COURT.bot - COURT.top);
  // Wood planks.
  ctx.strokeStyle = 'rgba(120,80,30,0.18)';
  ctx.lineWidth = 1;
  for (let x = COURT.x0 + 38; x < COURT.x1; x += 38) {
    ctx.beginPath(); ctx.moveTo(x, COURT.top); ctx.lineTo(x, COURT.bot); ctx.stroke();
  }
  // Sheen.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.moveTo(COURT.x0, COURT.top); ctx.lineTo(500, COURT.top);
  ctx.lineTo(300, COURT.bot); ctx.lineTo(COURT.x0, COURT.bot);
  ctx.closePath(); ctx.fill();
  // Boundary + markings (white, 3 px).
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(COURT.x0, COURT.top, COURT.x1 - COURT.x0, COURT.bot - COURT.top);
  const mid = courtToScreen(20, 10);
  ctx.beginPath(); ctx.moveTo(mid.x, COURT.top); ctx.lineTo(mid.x, COURT.bot); ctx.stroke();
  ctx.beginPath(); ctx.arc(mid.x, mid.y, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(mid.x, mid.y, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty areas (the D): 6 m from each end, with a semicircular arc
  // bulging toward the centre — never a full circle.
  for (const end of [0, 40]) {
    const p = courtToScreen(end, 10);
    const w = 6 * PX_M;
    const x0 = end === 0 ? COURT.x0 : COURT.x1 - w;
    ctx.strokeRect(x0, COURT.top + 62, w, COURT.bot - COURT.top - 124);
    ctx.beginPath();
    if (end === 0) ctx.arc(COURT.x0 + w, p.y, 46, -Math.PI / 2, Math.PI / 2);
    else ctx.arc(COURT.x1 - w, p.y, 46, Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    // 10 m penalty spot.
    const spot = courtToScreen(end === 0 ? 10 : 30, 10);
    ctx.beginPath(); ctx.arc(spot.x, spot.y, 4, 0, Math.PI * 2); ctx.fill();
    // Corner arcs: quarter-circles inside the court only.
    const corners = end === 0
      ? [[0, 0, 0, Math.PI / 2], [0, 20, -Math.PI / 2, 0]]
      : [[40, 0, Math.PI / 2, Math.PI], [40, 20, Math.PI, Math.PI * 1.5]];
    for (const [cx, cz, a0, a1] of corners) {
      const c = courtToScreen(cx, cz);
      ctx.beginPath(); ctx.arc(c.x, c.y, 26, a0, a1); ctx.stroke();
    }
  }
}

function drawGoal(ctx, end) {
  // Goal frame standing on the court plane at the end line, with a net.
  // end: 0 = left goal, 40 = right goal.
  const gx = end === 0 ? COURT.x0 : COURT.x1;
  const top = courtToScreen(end, COURT.goalZ0);
  const bot = courtToScreen(end, COURT.goalZ1);
  const dir = end === 0 ? -1 : 1;
  const height = 96;
  const depth = 34;
  ctx.save();
  // Net (behind the frame): bright white mesh so the goal reads at a glance.
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.moveTo(gx, top.y - height);
  ctx.lineTo(gx + dir * depth, top.y - height + 14);
  ctx.lineTo(gx + dir * depth, bot.y + 6);
  ctx.lineTo(gx, bot.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,70,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    ctx.beginPath();
    ctx.moveTo(gx + dir * depth * t * 0.4, top.y - height + (bot.y - top.y) * t * 0.2);
    ctx.lineTo(gx + dir * depth * t * 0.4, bot.y - (bot.y - top.y) * t * 0.15);
    ctx.stroke();
  }
  // Posts + crossbar (white, 6 px).
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(gx, top.y); ctx.lineTo(gx, top.y - height);
  ctx.lineTo(gx, bot.y - height); ctx.lineTo(gx, bot.y);
  ctx.stroke();
  // Base line marker.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(gx - 3, top.y - 4, 6, 8);
  ctx.fillRect(gx - 3, bot.y - 4, 6, 8);
  ctx.restore();
}

export function drawArena(ctx, S, rng) {
  drawSkyline(ctx, rng);
  drawCrowd(ctx, rng, S.crowd);
  drawLedBoards(ctx, S.frozen ? 0 : S.clock.seconds);
  drawCourtFloor(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 40);
}
