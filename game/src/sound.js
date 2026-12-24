// Tiny harbour sounds from oscillators alone: gull-soft chimes for
// pickups, a wooden knock for timber, a bell for a beacon catching light.
// Nothing is loaded; the first user gesture wakes the audio context.

let ctx = null;
let enabled = true;

export function setSoundEnabled(on) { enabled = on; }
export function soundEnabled() { return enabled; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, delay = 0, slide = 0) {
  if (!enabled) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  pickup() { tone(880, 0.16, 'sine', 0.1); tone(1318, 0.22, 'sine', 0.09, 0.07); },
  coin() { tone(1568, 0.12, 'triangle', 0.1); tone(2093, 0.18, 'triangle', 0.08, 0.06); },
  chop() { tone(140, 0.12, 'square', 0.08, 0, -60); tone(90, 0.16, 'triangle', 0.12, 0.02, -30); },
  talk() { tone(523, 0.12, 'sine', 0.07); tone(659, 0.14, 'sine', 0.07, 0.08); },
  quest() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, i * 0.11)); },
  beacon() { tone(392, 1.4, 'sine', 0.16); tone(587, 1.2, 'sine', 0.1, 0.05); tone(784, 1.6, 'triangle', 0.12, 0.12); },
  splash() { tone(300, 0.25, 'sine', 0.06, 0, -180); },
  hurt() { tone(220, 0.2, 'sawtooth', 0.07, 0, -90); },
  waypoint() { tone(740, 0.1, 'sine', 0.06); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.42, 'triangle', 0.12, i * 0.16)); },
};
