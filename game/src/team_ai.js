// Team AI: teammates make runs into space, opponents press, hold a
// defensive shape and track back; the keeper dives on shots and plays as a
// fly keeper when the team trails late. Pressing is a STATE with a cost:
// it drains stamina and risks a foul, so it is used in bursts, not always.
import { movePlayer } from './player.js';
import { clamp, dist } from './util.js';
import { COURT } from './court.js';

// Attack direction: +1 means the team attacks the right-hand goal.
export function attackDir(S, team) {
  const homeFirst = S.clock.half === 1;
  if (team === 'home') return homeFirst ? 1 : -1;
  return homeFirst ? -1 : 1;
}

function homeBase(S, p) {
  // Diamond shape, relative to the team's own half.
  const dir = attackDir(S, p.team);
  const own = dir === 1 ? 0 : 40; // own goal line x
  const sign = dir;
  const spots = {
    GK: { x: own + sign * 2.5, z: 10 },
    DF: { x: own + sign * 11, z: 10 },
    WG: { x: own + sign * 17, z: p.num === 7 ? 4.5 : 15.5 },
    PV: { x: own + sign * 26, z: 10 },
  };
  return spots[p.role] || spots.PV;
}

export function stepAI(S, dt) {
  const ball = S.ball;
  const hasBall = ball.lastTouch;
  for (const p of S.players) {
    if (!p.onCourt || p.bench) continue;
    if (S.controlled === p) continue; // human-controlled
    if (p.role === 'GK') { stepKeeper(S, p, dt); continue; }
    const base = homeBase(S, p);
    // The team with the ball pushes up; the team without drops into shape.
    const mine = hasBall === p.team;
    const push = mine ? 5 : -2;
    let tx = base.x + attackDir(S, p.team) * push;
    let tz = base.z;
    // Teammates of the carrier make runs into space.
    if (mine && p !== S.carrier) {
      const away = attackDir(S, p.team);
      tx = clamp(base.x + away * 8, 3, 37);
      tz = clamp(base.z + (p.num % 2 === 0 ? -3 : 3), 2, 18);
    }
    // Nearest defender to the ball presses (in bursts).
    const dBall = dist(p.x, p.z, ball.x, ball.z);
    const isClosest = nearestDefender(S, p.team) === p;
    if (!mine && isClosest && dBall < 12 && ball.h < 1.2) {
      // Press only while stamina allows; pressing costs stamina + foul risk.
      if (p.stamina > 25) {
        p.pressing = true;
        tx = ball.x; tz = ball.z;
        p.stamina = Math.max(0, p.stamina - dt * 6);
      } else {
        p.pressing = false;
      }
    } else {
      p.pressing = false;
    }
    // Move toward target.
    const dx = tx - p.x, dz = tz - p.z;
    if (Math.hypot(dx, dz) > 0.4) movePlayer(p, dx, dz, dt);
  }
}

function nearestDefender(S, team) {
  let best = null, bd = Infinity;
  for (const p of S.players) {
    if (p.team !== team || !p.onCourt || p.role === 'GK') continue;
    const d = dist(p.x, p.z, S.ball.x, S.ball.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function stepKeeper(S, p, dt) {
  const ball = S.ball;
  const dir = attackDir(S, p.team);
  const own = dir === 1 ? 0 : 40;
  // Fly keeper: when trailing by one with under 5:00 left, the keeper
  // joins the attack as an extra outfielder.
  const trailing = S.score[p.team === 'home' ? 'a' : 'h'] - S.score[p.team === 'home' ? 'h' : 'a'];
  const late = (2400 - S.clock.seconds) < 300;
  const fly = trailing > 0 && late && S.phase === 'play';
  S.flyKeeper[p.team] = fly;
  let tx, tz;
  if (fly) {
    tx = own + dir * 16; tz = 10;
  } else {
    // Stay on the goal line, tracking the ball's z.
    tx = own + dir * 2.2;
    tz = clamp(ball.z, 7, 13);
  }
  // Dive when a shot is coming at the goal.
  const ballComing = (dir === 1 && ball.vx < -6) || (dir === -1 && ball.vx > 6);
  const nearGoal = Math.abs(ball.x - own) < 14;
  if (ballComing && nearGoal && ball.h < 2.4 && p.dive <= 0) {
    p.dive = 0.55; // dive lasts 0.55 s
    // Keeper reach: a dive covers the mouth; the save roll happens in shooting.js.
  }
  if (p.dive > 0) p.dive -= dt;
  const dx = tx - p.x, dz = tz - p.z;
  if (Math.hypot(dx, dz) > 0.3) movePlayer(p, dx, dz, dt);
}

export function nearestToBall(S, team) {
  let best = null, bd = Infinity;
  for (const p of S.players) {
    if (p.team !== team || !p.onCourt || p.role === 'GK') continue;
    const d = dist(p.x, p.z, S.ball.x, S.ball.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// Who has the ball: the closest on-court player within 1.1 m, ball on the ground.
// The last kicker is skipped while the free-ball grace runs, so a just-kicked
// ball cannot be re-grabbed from the kicker's feet before it travels.
export function carrierOf(S) {
  if (S.ball.h > 1.0) return null;
  let best = null, bd = Infinity;
  for (const p of S.players) {
    if (!p.onCourt) continue;
    if (S.freeBallT > 0 && p === S.lastKicker) continue;
    const d = dist(p.x, p.z, S.ball.x, S.ball.z);
    if (d < bd) { bd = d; best = p; }
  }
  return bd < 1.2 ? best : null;
}
