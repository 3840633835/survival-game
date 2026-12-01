// Embervale sound: everything is synthesized with WebAudio, no audio files.
// A soft plucked melody drifts over the vale by day; at night it thins to
// low drones. Effects are short oscillator/noise bursts. Audio only starts
// after the player's first gesture, so a silent page load stays silent.
let ctx = null;
let master = null;
let muted = false;
let musicTimer = 0;
let nightMode = false;

function ensure() {
  if (ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

export function initAudio() {
  if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game */ }
}

function noise(dur, vol, lowpass) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
  } catch { /* sound is decoration */ }
}

export const sfx = {
  chop() { noise(0.08, 0.35, 900); tone(140, 0.09, 'triangle', 0.25, 70); },
  pickup() { tone(660, 0.12, 'sine', 0.22, 990); },
  build() { noise(0.16, 0.4, 500); tone(90, 0.18, 'triangle', 0.3, 55); },
  eat() { tone(320, 0.08, 'sine', 0.2, 240); setTimeout(() => tone(380, 0.08, 'sine', 0.18, 280), 90); },
  swing() { noise(0.12, 0.18, 2400); },
  hit() { tone(220, 0.1, 'square', 0.18, 110); noise(0.06, 0.25, 1200); },
  hurt() { tone(180, 0.25, 'sawtooth', 0.22, 70); },
  growl() { tone(70, 0.7, 'sawtooth', 0.16, 48); },
  fire() { noise(0.3, 0.1, 400); },
  dawn() { tone(392, 0.5, 'sine', 0.16); setTimeout(() => tone(523, 0.6, 'sine', 0.16), 160); },
  dusk() { tone(311, 0.5, 'sine', 0.15); setTimeout(() => tone(233, 0.7, 'sine', 0.15), 180); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.2), i * 150)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'triangle', 0.18), i * 180)); },
};

// A slow generative pluck: pentatonic notes, sparser and lower at night.
const DAY_SCALE = [392, 440, 494, 587, 659, 784];
const NIGHT_SCALE = [262, 294, 330, 392, 440];
export function musicTick(dt, isNight) {
  nightMode = isNight;
  if (!ctx || muted) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = nightMode ? 1.6 + Math.random() * 1.8 : 0.9 + Math.random() * 1.2;
  const scale = nightMode ? NIGHT_SCALE : DAY_SCALE;
  const f = scale[Math.floor(Math.random() * scale.length)];
  tone(f, 1.4, 'triangle', 0.07);
  if (Math.random() < 0.3) setTimeout(() => tone(f * 1.5, 1.1, 'sine', 0.04), 220);
}
