// Small shared helpers: a seeded RNG (deterministic staged shots), clamps,
// clock formatting. Nothing here knows about the canvas.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }

// Futsal clock: 2 x 20:00 halves. seconds is match seconds (0..2400).
export function fmtClock(seconds) {
  const s = Math.floor(seconds);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
export function halfOf(seconds) { return seconds < 1200 ? 1 : 2; }
export function halfLabel(seconds) { return seconds < 1200 ? '1ST HALF' : '2ND HALF'; }
export function timeLeft(seconds) { return Math.max(0, 2400 - seconds); }
export function fmtLeft(seconds) {
  const s = Math.floor(timeLeft(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
