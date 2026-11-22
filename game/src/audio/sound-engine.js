// Ditbury's sound: one WebAudio context, opened on the first key press or click (browsers keep
// audio shut until a person does something), the master volume from the settings, and three
// buses mixed into it: effects (guns, crashes, cash), the street (engines, sirens, rotors) and
// the radio. Guns, crashes, engines and sirens are recorded samples (sample-bank.js); the HUD's
// little stings and beeps are synthesised here from oscillators. Nothing plays in screenshot
// mode or a headless test: they never unlock it.
import { loadSamples } from './sample-bank.js';

export const MIX = { sfx: 0.9, street: 0.7, radio: 0.55, hearing: 140 };

export function createSoundEngine() {
  const s = { ctx: null, master: null, buses: {}, noise: null, volume: 0.8 };

  s.unlock = () => {
    if (s.ctx) { if (s.ctx.state === 'suspended') s.ctx.resume(); return; }
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    s.ctx = new Ctx();
    s.master = s.ctx.createGain();
    s.master.gain.value = s.volume;
    // a gentle limiter, so a pile-up and a shotgun at once do not clip
    const limit = s.ctx.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.ratio.value = 8;
    s.master.connect(limit).connect(s.ctx.destination);
    for (const [name, level] of Object.entries({ sfx: MIX.sfx, street: MIX.street, radio: MIX.radio })) {
      const g = s.ctx.createGain();
      g.gain.value = level;
      g.connect(s.master);
      s.buses[name] = g;
    }
    s.noise = whiteNoise(s.ctx, 2);
    loadSamples(s);
  };

  s.setVolume = (v) => {
    s.volume = v;
    if (s.master) s.master.gain.setTargetAtTime(v, s.ctx.currentTime, 0.05);
  };

  s.ready = () => !!s.ctx && s.ctx.state === 'running';
  return s;
}

function whiteNoise(ctx, seconds) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let x = 0x1234567;
  for (let i = 0; i < d.length; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; // xorshift: no Math.random, same noise every load
    d[i] = ((x >>> 0) / 4294967296) * 2 - 1;
  }
  return buf;
}

// How loud a sound at (x, z) is for Andrei: full within a few metres, gone past `MIX.hearing`.
export function distanceGain(listener, x, z, range = MIX.hearing) {
  const d = Math.hypot(x - listener.x, z - listener.z);
  return Math.max(0, 1 - d / range) ** 2 / (1 + d * 0.02);
}

// A tone with an attack-decay envelope: `type` oscillator from `f0` sliding to `f1` Hz.
export function tone(s, bus, { type = 'sine', f0 = 440, f1 = f0, at = 0, attack = 0.005, decay = 0.2, gain = 0.4 }) {
  if (!s.ctx || gain <= 0.001) return;
  const t = s.ctx.currentTime + at;
  const osc = s.ctx.createOscillator();
  const g = s.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + attack + decay);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  osc.connect(g).connect(s.buses[bus]);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

// A burst of filtered noise, for the small synthesised touches (the hiss on a phone line).
export function noiseBurst(s, bus, { filter = 'lowpass', freq = 1200, q = 0.7, at = 0, attack = 0.002, decay = 0.15, gain = 0.5, sweepTo = null }) {
  if (!s.ctx || gain <= 0.001) return;
  const t = s.ctx.currentTime + at;
  const src = s.ctx.createBufferSource();
  src.buffer = s.noise;
  src.playbackRate.value = 0.8 + ((t * 7919) % 1) * 0.4; // a little variety from shot to shot
  const f = s.ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + attack + decay);
  f.Q.value = q;
  const g = s.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  src.connect(f).connect(g).connect(s.buses[bus]);
  src.start(t, (t * 0.37) % 1.5);
  src.stop(t + attack + decay + 0.05);
}
