// The four staged match states the screenshots are taken from. Every
// number is fixed here, so re-captures are byte-identical and the story is
// one match: 05:12 0-0 -> 14:37 1-0 -> 28:41 1-1 -> 40:00 2-1.
// KILNWORKS vs NORTHLIGHT, The Vault Cup Final. Clock 2 x 20:00.
import { resetBall } from './ball.js';
import { spawnConfetti } from './crowd.js';

// Set one player's position + stamina in a staged state.
function place(S, name, x, z, stamina) {
  const p = S.players.find((q) => q.name === name);
  if (!p) return;
  p.x = x; p.z = z; p.stamina = stamina;
  p.pressing = false; p.dive = 0; p.airborne = 0; p.celebrate = 0;
  return p;
}
function benchSwap(S, outName, inName, x, z, stamina) {
  const out = S.players.find((q) => q.name === outName);
  const inn = S.players.find((q) => q.name === inName);
  if (out) { out.onCourt = false; out.bench = true; }
  if (inn) { inn.onCourt = true; inn.bench = false; inn.x = x; inn.z = z; inn.stamina = stamina; }
}

function setStats(S, o) {
  S.clock.seconds = o.clock;
  S.clock.half = o.clock < 1200 ? 1 : 2;
  S.clock.fulltime = !!o.fulltime;
  S.score = { h: o.scoreH, a: o.scoreA };
  S.scorers = o.scorers || [];
  S.fouls = { h: o.foulsH, a: o.foulsA };
  S.stats.fouls = { home: o.foulsH, away: o.foulsA };
  S.crowd.meter = o.crowd;
  S.stats.poss = { home: o.possH, away: o.possA };
  S.stats.passes = {
    home: { att: o.passHAtt, comp: o.passHComp },
    away: { att: o.passAAtt, comp: o.passAComp },
  };
  S.stats.shots = { home: o.shotsH, away: o.shotsA };
  S.stats.onTarget = { home: o.otH, away: o.otA };
  S.stats.shotMap = o.shotMap || [];
  S.stats.subsUsed = { home: o.subsH || 0, away: o.subsA || 0 };
  S.stats.wallPasses = o.wallPasses || 0;
  S.subEvents = o.subEvents || [];
  S.flyKeeper = { home: !!o.flyH, away: !!o.flyA };
}

export function applyStaged(S, shot) {
  // Frozen frame: the LED scroll stops, so no sponsor text is cut off.
  S.frozen = true;
  // Start from a clean slate: everyone on court, no banners, no charges.
  for (const p of S.players) {
    p.onCourt = !['COBB', 'PELL', 'SABLE', 'ROOK'].includes(p.name);
    p.bench = ['COBB', 'PELL', 'SABLE', 'ROOK'].includes(p.name);
    p.stamina = 90;
  }
  S.banner = null; S.restart = null; S.penalty = null;
  S.passState = { charging: false, power: 0, target: null, laneBlocked: false, wallOption: false };
  S.shotState = { charging: false, power: 0, overhead: false };
  S.pendingPass = null; S.pendingShot = null;
  S.captions = [];
  S.showProof = false;
  S.phase = 'play';
  S.crowd.confetti = [];

  if (shot === 'cover') {
    setStats(S, {
      clock: 312, scoreH: 0, scoreA: 0, foulsH: 0, foulsA: 0, crowd: 42,
      possH: 168, possA: 144, passHAtt: 28, passHComp: 24, passAAtt: 24, passAComp: 20,
      shotsH: 1, shotsA: 0, otH: 1, otA: 0,
      shotMap: [{ x: 29.5, z: 8.5, team: 'home', goal: false }],
    });
    place(S, 'FENN', 2.5, 10, 94);
    place(S, 'MARLOW', 11, 10, 91);
    const kettle = place(S, 'KETTLE', 29.5, 8.5, 88);
    kettle.airborne = 1; kettle.overhead = true;
    place(S, 'SORREL', 20, 15, 86);
    place(S, 'DRAY', 26, 12, 90);
    const haldane = place(S, 'HALDANE', 37.3, 10.2, 93);
    haldane.dive = 0.5;
    place(S, 'VOSS', 30, 10, 90);
    place(S, 'LARKIN', 24, 5, 87);
    place(S, 'ODELL', 24, 15, 89);
    place(S, 'ISKRA', 18, 10, 88);
    resetBall(S.ball, 33.2, 9.2);
    S.ball.h = 2.1; S.ball.vh = 6; S.ball.vx = 8; S.ball.vz = -1;
    S.ball.trail = [
      { x: 880, y: 442 }, { x: 905, y: 428 }, { x: 930, y: 414 },
      { x: 955, y: 402 }, { x: 982, y: 393 }, { x: 1008, y: 389 },
    ];
    S.carrier = null;
    S.controlled = S.players.find((p) => p.name === 'DRAY');
    S.captions = [
      { text: 'KETTLE — OVERHEAD KICK!', x: 820, y: 360, color: '#ffd60a' },
      { text: 'KEEPER AT FULL STRETCH', x: 1150, y: 360, color: '#ffffff' },
    ];
  }

  if (shot === 'press') {
    setStats(S, {
      clock: 877, scoreH: 1, scoreA: 0, foulsH: 2, foulsA: 1, crowd: 58,
      possH: 482, possA: 395, passHAtt: 48, passHComp: 41, passAAtt: 44, passAComp: 35,
      shotsH: 3, shotsA: 1, otH: 2, otA: 0,
      scorers: [{ name: 'MARLOW', minute: 14 }],
      shotMap: [
        { x: 34, z: 9, team: 'home', goal: true },
        { x: 28, z: 7, team: 'home', goal: false },
        { x: 30, z: 13, team: 'home', goal: false },
        { x: 12, z: 11, team: 'away', goal: false },
      ],
    });
    place(S, 'FENN', 2.5, 10, 92);
    place(S, 'MARLOW', 12, 9, 74);
    place(S, 'KETTLE', 30, 5.5, 79);
    place(S, 'SORREL', 18, 16, 58);
    place(S, 'DRAY', 24, 12, 88);
    place(S, 'HALDANE', 37.5, 10, 90);
    const voss = place(S, 'VOSS', 23, 11, 72);
    voss.pressing = true;
    place(S, 'LARKIN', 27, 8.5, 81);
    place(S, 'ODELL', 26, 15, 91);
    place(S, 'ISKRA', 18, 10, 84);
    resetBall(S.ball, 24.6, 12);
    S.carrier = S.players.find((p) => p.name === 'DRAY');
    S.controlled = S.carrier;
    S.passState = {
      charging: true, power: 0.62,
      target: S.players.find((p) => p.name === 'KETTLE'),
      laneBlocked: true, wallOption: true,
    };
  }

  if (shot === 'proof') {
    setStats(S, {
      clock: 1721, scoreH: 1, scoreA: 1, foulsH: 5, foulsA: 3, crowd: 63,
      possH: 895, possA: 826, passHAtt: 88, passHComp: 74, passAAtt: 79, passAComp: 61,
      shotsH: 6, shotsA: 4, otH: 4, otA: 2, subsH: 1, subsA: 1, wallPasses: 3,
      scorers: [{ name: 'MARLOW', minute: 14 }, { name: 'VOSS', minute: 27 }],
      shotMap: [
        { x: 34, z: 9, team: 'home', goal: true },
        { x: 28, z: 7, team: 'home', goal: false },
        { x: 30, z: 13, team: 'home', goal: false },
        { x: 26, z: 11, team: 'home', goal: false },
        { x: 32, z: 6, team: 'home', goal: false },
        { x: 24, z: 14, team: 'home', goal: false },
        { x: 6, z: 11, team: 'away', goal: true },
        { x: 12, z: 8, team: 'away', goal: false },
        { x: 14, z: 13, team: 'away', goal: false },
        { x: 10, z: 10, team: 'away', goal: false },
      ],
      subEvents: [
        { team: 'home', out: 'SORREL', in: 'COBB', clock: 1320 },
        { team: 'away', out: 'ODELL', in: 'SABLE', clock: 1500 },
      ],
    });
    place(S, 'FENN', 2.5, 10, 88);
    place(S, 'MARLOW', 12, 9, 58);
    place(S, 'KETTLE', 29, 6, 55);
    place(S, 'DRAY', 25, 11, 60);
    benchSwap(S, 'SORREL', 'COBB', 18, 15.5, 71);
    const sorrel = S.players.find((p) => p.name === 'SORREL');
    if (sorrel) sorrel.stamina = 71;
    place(S, 'HALDANE', 37.5, 10, 86);
    place(S, 'VOSS', 29, 10, 54);
    place(S, 'LARKIN', 23, 5, 59);
    place(S, 'ISKRA', 15, 10, 49);
    benchSwap(S, 'ODELL', 'SABLE', 23, 15.5, 66);
    const odell = S.players.find((p) => p.name === 'ODELL');
    if (odell) odell.stamina = 78;
    resetBall(S.ball, 20, 10);
    S.carrier = null;
    S.controlled = S.players.find((p) => p.name === 'DRAY');
    S.showProof = true;
  }

  if (shot === 'fulltime') {
    setStats(S, {
      clock: 2400, scoreH: 2, scoreA: 1, foulsH: 5, foulsA: 4, crowd: 95, fulltime: true,
      possH: 1248, possA: 1152, passHAtt: 112, passHComp: 96, passAAtt: 101, passAComp: 81,
      shotsH: 9, shotsA: 6, otH: 6, otA: 3, subsH: 2, subsA: 1, wallPasses: 5,
      scorers: [
        { name: 'MARLOW', minute: 14 },
        { name: 'VOSS', minute: 27 },
        { name: 'KETTLE', minute: 39 },
      ],
      shotMap: [
        { x: 34, z: 9, team: 'home', goal: true },
        { x: 28, z: 7, team: 'home', goal: false },
        { x: 30, z: 13, team: 'home', goal: false },
        { x: 26, z: 11, team: 'home', goal: false },
        { x: 32, z: 6, team: 'home', goal: false },
        { x: 24, z: 14, team: 'home', goal: false },
        { x: 33, z: 8, team: 'home', goal: true },
        { x: 29, z: 12, team: 'home', goal: false },
        { x: 35, z: 10, team: 'home', goal: false },
        { x: 6, z: 11, team: 'away', goal: true },
        { x: 12, z: 8, team: 'away', goal: false },
        { x: 14, z: 13, team: 'away', goal: false },
        { x: 10, z: 10, team: 'away', goal: false },
        { x: 13, z: 9, team: 'away', goal: false },
        { x: 11, z: 12, team: 'away', goal: false },
      ],
      subEvents: [
        { team: 'home', out: 'SORREL', in: 'COBB', clock: 1320 },
        { team: 'away', out: 'ODELL', in: 'SABLE', clock: 1500 },
        { team: 'home', out: 'MARLOW', in: 'PELL', clock: 2160 },
      ],
    });
    place(S, 'FENN', 3, 10, 84);
    const kettle = place(S, 'KETTLE', 35, 9, 51);
    kettle.airborne = 0.5; kettle.celebrate = 1;
    place(S, 'DRAY', 33, 12, 55);
    // Rolling subs from the match story still hold: COBB is on for SORREL
    // (22'), SABLE is on for ODELL (25'), PELL is on for MARLOW (36').
    benchSwap(S, 'SORREL', 'COBB', 31, 8, 62);
    const sorrel = S.players.find((p) => p.name === 'SORREL');
    if (sorrel) sorrel.stamina = 66;
    benchSwap(S, 'MARLOW', 'PELL', 28, 11, 78);
    const marlow = S.players.find((p) => p.name === 'MARLOW');
    if (marlow) marlow.stamina = 48;
    const haldane = place(S, 'HALDANE', 37.8, 10.5, 82);
    haldane.dive = 1;
    place(S, 'VOSS', 30, 10, 46);
    place(S, 'LARKIN', 26, 6, 52);
    place(S, 'ISKRA', 20, 10, 49);
    benchSwap(S, 'ODELL', 'SABLE', 26, 14, 58);
    const odell = S.players.find((p) => p.name === 'ODELL');
    if (odell) odell.stamina = 61;
    resetBall(S.ball, 40.3, 10.2);
    S.carrier = null;
    S.controlled = S.players.find((p) => p.name === 'KETTLE');
    S.phase = 'fulltime';
    // Seeded confetti, frozen mid-air for the deterministic shot.
    spawnConfetti(S, 120);
  }
  return S;
}
