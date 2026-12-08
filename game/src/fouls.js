// Accumulated fouls: the consequence cascade. Every foul adds to the
// team's count; at 5 fouls the panel warns NEXT FOUL = 10M PENALTY; the
// 6th foul gives a direct shot from 10 m with only the keeper to beat.
// Restarts (kick-in, corner, goal clearance) run a 4-second countdown.
import { COURT } from './court.js';
import { resetBall } from './ball.js';
import { releaseShot } from './shooting.js';

export const FOUL_LIMIT = 5; // at 5 fouls, the next foul is a 10 m penalty

export function commitFoul(S, team, fouler) {
  const k = team === 'home' ? 'h' : 'a';
  S.fouls[k]++;
  S.stats.fouls[team] = S.fouls[k];
  const n = S.fouls[k];
  if (n > FOUL_LIMIT) {
    // 6th foul: 10 m double penalty.
    S.phase = 'penalty10m';
    S.penalty = { team: team === 'home' ? 'away' : 'home', shooter: null, taken: false };
    S.banner = { text: '10M PENALTY — 6TH FOUL!', sub: 'Direct shot from 10 metres, keeper only', t: 0, dur: 3 };
    return 'penalty';
  }
  if (n === FOUL_LIMIT) {
    S.banner = { text: 'NEXT FOUL = 10M PENALTY', sub: `${team === 'home' ? 'KILNWORKS' : 'NORTHLIGHT'} on 5 fouls — every tackle is a risk now`, t: 0, dur: 3 };
  }
  return 'foul';
}

export function startPenalty(S) {
  // Place the ball on the 10 m spot in front of the fouled team's goal.
  const pen = S.penalty;
  const dir = pen.team === 'home' ? 1 : -1;
  const goalX = dir === 1 ? COURT.len : 0;
  resetBall(S.ball, goalX - dir * 10, 10);
  // The best shooter takes it; the keeper sets on the line.
  const shooters = S.players.filter((p) => p.team === pen.team && p.onCourt && p.role !== 'GK');
  pen.shooter = shooters.sort((a, b) => b.stamina - a.stamina)[0] || shooters[0];
  if (pen.shooter) { pen.shooter.x = S.ball.x - dir * 1.5; pen.shooter.z = 10; }
  const keeper = S.players.find((p) => p.team !== pen.team && p.role === 'GK' && p.onCourt);
  if (keeper) { keeper.x = goalX - dir * 1.5; keeper.z = 10; keeper.dive = 0; }
  S.controlled = pen.shooter;
  S.phase = 'penalty10m';
}

export function takePenalty(S) {
  // The shooter aims at a corner; the keeper gets one save roll (shooting.js).
  const pen = S.penalty;
  if (!pen || pen.taken) return;
  pen.taken = true;
  S.shotState.charging = false;
  S.shotState.power = 0.85;
  S.shotState.overhead = false;
  S.carrier = pen.shooter;
  S.aim = { x: pen.team === 'home' ? COURT.len : 0, z: S.rng() < 0.5 ? COURT.goalZ0 + 0.5 : COURT.goalZ1 - 0.5 };
  releaseShot(S);
  S.phase = 'play';
}

export function startRestart(S, kind, team) {
  // Dead-ball restart with a 4-second countdown: kick-in / corner / clearance.
  S.phase = 'deadball';
  S.restart = { kind, team, t: 4.0 };
  const dir = team === 'home' ? 1 : -1;
  if (kind === 'kickoff') {
    resetBall(S.ball, 20, 10);
    S.banner = { text: 'KICK-OFF', sub: '', t: 0, dur: 1.5 };
  } else if (kind === 'corner') {
    resetBall(S.ball, dir === 1 ? 39 : 1, team === 'home' ? 1 : 19);
  } else if (kind === 'kickin') {
    resetBall(S.ball, S.ball.x, S.ball.z < 10 ? 1 : 19);
  } else {
    // Goal clearance: keeper's ball, 6 m out.
    const goalX = dir === 1 ? 0 : 40;
    resetBall(S.ball, goalX + dir * 6, 10);
  }
  // Place the taker by the ball.
  const taker = S.players.find((p) => p.team === team && p.onCourt && p.role !== 'GK');
  if (taker) { taker.x = S.ball.x - dir * 1.2; taker.z = S.ball.z; }
  S.controlled = taker || S.controlled;
}
