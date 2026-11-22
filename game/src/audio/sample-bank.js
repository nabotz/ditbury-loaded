// The recorded sound effects: one-shots (each gun, punches, crashes, the explosion, a car door,
// footsteps, a reload, a horn, a drone going down, a poster tearing) and seamless loops (the car
// engine, the Zipline 600, the Riptide's outboard, tyres in a slide, the DPD siren, Air One's
// rotor, a DitburyOS drone's whine). They were made for the game with Stable Audio 3 Small SFX
// (Stability AI Community License; powered by Stability AI), trimmed, levelled and looped, and
// live in game/audio/sfx/ as small mono Ogg Vorbis files. They are fetched and decoded once,
// when the sound engine opens; the local server has no range requests, so each file comes whole.

export const SFX_FILES = [
  'pistol', 'smg', 'shotgun', 'punch', 'crash-light', 'crash-heavy', 'explosion', 'door',
  'footstep', 'reload', 'horn', 'drone-down', 'rip',
  'engine', 'bike', 'outboard', 'tyres', 'siren', 'rotor', 'drone-hum',
];

export function loadSamples(s) {
  if (s.samples) return;
  s.samples = {};
  for (const name of SFX_FILES) {
    fetch(`audio/sfx/${name}.ogg`)
      .then((r) => r.arrayBuffer())
      .then((b) => s.ctx.decodeAudioData(b))
      .then((buffer) => { s.samples[name] = buffer; })
      .catch(() => { /* a missing file only means that sound stays silent */ });
  }
}

// A small, repeatable wobble in pitch so the tenth shot does not sound like a copy of the first.
let wobbleSeed = 0x9e3779b9;
export function wobble(amount) {
  wobbleSeed ^= wobbleSeed << 13; wobbleSeed ^= wobbleSeed >>> 17; wobbleSeed ^= wobbleSeed << 5;
  return 1 + (((wobbleSeed >>> 0) / 4294967296) * 2 - 1) * amount;
}

// Plays a one-shot on a bus. `rate` shifts pitch and speed together; `cutoff` dulls it (a shot
// heard from two blocks away has lost its crack).
export function playSample(s, bus, name, { gain = 1, rate = 1, at = 0, cutoff = 0 } = {}) {
  const buffer = s.samples?.[name];
  if (!buffer || gain <= 0.003) return;
  const t = s.ctx.currentTime + at;
  const src = s.ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const g = s.ctx.createGain();
  g.gain.value = gain;
  if (cutoff) {
    const f = s.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    src.connect(f).connect(g);
  } else src.connect(g);
  g.connect(s.buses[bus]);
  src.start(t);
}

// How much of a far sound's top end survives: full up close, a dull thud at the edge of hearing.
export function distanceCutoff(gain) {
  return 900 + 15000 * Math.min(1, gain * 1.6);
}

// A looping voice on the street bus whose level, pitch and brightness the caller moves every
// frame. It stays silent until its file is decoded, then starts on the next steer.
export function loopVoice(name) {
  return { name, src: null, gain: null, filter: null };
}

export function steerLoop(s, v, level, rate = 1, cutoff = 20000) {
  if (!v.src) {
    const buffer = s.samples?.[v.name];
    if (!buffer || level <= 0.001) return;
    v.src = s.ctx.createBufferSource();
    v.src.buffer = buffer;
    v.src.loop = true;
    v.filter = s.ctx.createBiquadFilter();
    v.filter.type = 'lowpass';
    v.gain = s.ctx.createGain();
    v.gain.gain.value = 0;
    v.src.connect(v.filter).connect(v.gain).connect(s.buses.street);
    // start each loop at its own point, so two engines on the same file never phase together
    v.src.start(0, (buffer.duration * 0.37 * v.name.length) % buffer.duration);
  }
  const t = s.ctx.currentTime;
  v.gain.gain.setTargetAtTime(level, t, 0.06);
  v.src.playbackRate.setTargetAtTime(rate, t, 0.05);
  v.filter.frequency.setTargetAtTime(cutoff, t, 0.08);
}
