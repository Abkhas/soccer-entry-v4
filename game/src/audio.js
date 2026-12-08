// Synthesised sounds only (WebAudio, no files, no commercial audio):
// whistle, kick thump, crowd swell. Audio never blocks loading — every
// call is guarded and the context is created lazily on first user input.
let ctx = null;
function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, gain, when = 0) {
  const c = audio();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, c.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + when + dur);
    o.connect(g).connect(c.destination);
    o.start(c.currentTime + when);
    o.stop(c.currentTime + when + dur);
  } catch { /* sound is a bonus; never break the game */ }
}

function noise(dur, gain, filterFreq) {
  const c = audio();
  if (!c) return;
  try {
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch { /* sound is a bonus */ }
}

export const sfx = {
  unlock() { audio(); },
  whistle(long = false) {
    tone(2350, long ? 0.9 : 0.25, 'square', 0.05);
    if (long) { tone(2350, 0.9, 'square', 0.05, 1.0); tone(2350, 0.9, 'square', 0.05, 2.0); }
  },
  kick(power = 0.5) { tone(120 + power * 60, 0.12, 'sine', 0.12 + power * 0.1); noise(0.08, 0.08, 900); },
  goal() { noise(1.6, 0.16, 1200); tone(660, 0.5, 'triangle', 0.06, 0.1); tone(880, 0.6, 'triangle', 0.06, 0.35); },
  foul() { tone(180, 0.2, 'sawtooth', 0.06); },
};
