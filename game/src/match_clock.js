// Match clock: 2 x 20-minute halves, halftime break, full time at 40:00.
// Live speed is 15x real time (a full match is about 2m40s); ?fast=1 runs
// 600x so the full-time path can be reached in a playtest in seconds.
// The clock only advances while the phase is 'play' or 'goal'.
import { fmtClock, halfOf } from './util.js';

export const HALF_SECONDS = 1200;
export const MATCH_SECONDS = 2400;
export const LIVE_SPEED = 15;
export const FAST_SPEED = 600;

export function createClock() {
  return { seconds: 0, half: 1, halftime: false, fulltime: false, speed: LIVE_SPEED };
}

export function tickClock(clock, dt, phase, fast) {
  if (clock.fulltime) return;
  if (phase !== 'play' && phase !== 'goal') return;
  const speed = fast ? FAST_SPEED : LIVE_SPEED;
  clock.seconds += dt * speed;
  const half = halfOf(Math.min(clock.seconds, MATCH_SECONDS - 0.001));
  if (half === 2 && clock.half === 1) {
    clock.half = 2;
    clock.halftime = true; // main.js pauses into the halftime break
  }
  if (clock.seconds >= MATCH_SECONDS) {
    clock.seconds = MATCH_SECONDS;
    clock.fulltime = true;
  }
}

export function clockText(clock) {
  if (clock.fulltime) return '40:00';
  return fmtClock(clock.seconds);
}

export function clockLabel(clock) {
  if (clock.fulltime) return 'FULL TIME';
  if (clock.halftime) return 'HALF TIME';
  return clock.half === 1 ? '1ST HALF' : '2ND HALF';
}
