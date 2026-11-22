// One-shot sounds for what just happened this step, read from the same events the feed reads:
// each gun has its own report (the Bayline 9's crack, the Wasp's rattle, the Breaker 12's boom),
// crashes thud by impact, horns honk, doors clunk, cash rings up, posters rip, drones pop, Air One
// explodes, and the story and the side activities get their stings (mission passed, a star
// gained, checkpoint chimes, the race countdown). Loudness falls off with distance from Andrei.
import { tone, noiseBurst, distanceGain } from './sound-engine.js';

const GUNS = {
  pistol: (s, g) => {
    noiseBurst(s, 'sfx', { filter: 'bandpass', freq: 2400, q: 0.8, decay: 0.12, gain: 0.9 * g });
    tone(s, 'sfx', { type: 'square', f0: 180, f1: 60, decay: 0.09, gain: 0.35 * g });
  },
  smg: (s, g) => {
    noiseBurst(s, 'sfx', { filter: 'bandpass', freq: 3200, q: 1, decay: 0.06, gain: 0.7 * g });
    tone(s, 'sfx', { type: 'square', f0: 240, f1: 90, decay: 0.05, gain: 0.25 * g });
  },
  shotgun: (s, g) => {
    noiseBurst(s, 'sfx', { filter: 'lowpass', freq: 1800, sweepTo: 300, decay: 0.45, gain: 1 * g });
    tone(s, 'sfx', { type: 'sine', f0: 110, f1: 40, decay: 0.3, gain: 0.6 * g });
  },
};

const chord = (s, notes, { step = 0.09, type = 'triangle', decay = 0.35, gain = 0.25 } = {}) => {
  notes.forEach((f, i) => tone(s, 'sfx', { type, f0: f, at: i * step, decay, gain }));
};

// Stings: short phrases for the HUD's big moments.
const STINGS = {
  passed: (s) => chord(s, [523, 659, 784, 1047], { step: 0.11, decay: 0.6, gain: 0.28 }),
  failed: (s) => chord(s, [392, 330, 262, 196], { step: 0.14, type: 'sawtooth', decay: 0.4, gain: 0.12 }),
  cash: (s) => { tone(s, 'sfx', { type: 'square', f0: 1568, decay: 0.08, gain: 0.12 }); tone(s, 'sfx', { type: 'square', f0: 2093, at: 0.07, decay: 0.25, gain: 0.12 }); },
  star: (s) => { tone(s, 'sfx', { type: 'sawtooth', f0: 880, f1: 660, decay: 0.18, gain: 0.12 }); tone(s, 'sfx', { type: 'sawtooth', f0: 880, f1: 660, at: 0.2, decay: 0.18, gain: 0.12 }); },
  calm: (s) => chord(s, [440, 554, 659], { step: 0.12, decay: 0.5, gain: 0.18 }),
  beep: (s) => tone(s, 'sfx', { type: 'square', f0: 660, decay: 0.16, gain: 0.16 }),
  go: (s) => tone(s, 'sfx', { type: 'square', f0: 1320, decay: 0.5, gain: 0.2 }),
  chime: (s) => chord(s, [988, 1319], { step: 0.06, type: 'sine', decay: 0.3, gain: 0.2 }),
  level: (s) => chord(s, [523, 659, 784, 1047, 1319], { step: 0.07, type: 'sine', decay: 0.7, gain: 0.22 }),
  ping: (s) => chord(s, [1175, 1568], { step: 0.08, type: 'sine', decay: 0.25, gain: 0.16 }),
};

function boom(s, g) {
  noiseBurst(s, 'sfx', { filter: 'lowpass', freq: 900, sweepTo: 80, attack: 0.01, decay: 1.4, gain: 1 * g });
  tone(s, 'sfx', { type: 'sine', f0: 70, f1: 30, decay: 1.1, gain: 0.8 * g });
}

export function playEventSounds(s, events, listener) {
  if (!s.ready()) return;
  const near = (e) => (e.x === undefined ? 1 : distanceGain(listener, e.x, e.z));
  for (const e of events) {
    switch (e.type) {
      case 'gunshot': (GUNS[e.weapon] ?? GUNS.pistol)(s, e.byPlayer ? 0.9 : near(e) * 0.8); break;
      case 'crash': {
        const g = Math.min(1, e.impact / 14) * near(e);
        noiseBurst(s, 'sfx', { filter: 'lowpass', freq: 500 + e.impact * 60, decay: 0.25 + e.impact * 0.02, gain: g });
        tone(s, 'sfx', { type: 'sine', f0: 90, f1: 45, decay: 0.2, gain: g * 0.7 });
        break;
      }
      case 'honk': tone(s, 'sfx', { type: 'square', f0: 392, decay: 0.35, attack: 0.02, gain: 0.12 * near(e) }); tone(s, 'sfx', { type: 'square', f0: 494, decay: 0.35, attack: 0.02, gain: 0.1 * near(e) }); break;
      case 'pedHit': case 'officerHit': noiseBurst(s, 'sfx', { freq: 400, decay: 0.12, gain: 0.6 * near(e) }); break;
      case 'personHit': if (e.how === 'punch') noiseBurst(s, 'sfx', { freq: 300, decay: 0.1, gain: 0.7 * near(e) }); break;
      case 'enterCar': case 'exitCar': noiseBurst(s, 'sfx', { filter: 'bandpass', freq: 220, q: 2, decay: 0.12, gain: 0.5 }); break;
      case 'reloading': noiseBurst(s, 'sfx', { filter: 'highpass', freq: 3000, decay: 0.04, gain: 0.3 }); noiseBurst(s, 'sfx', { filter: 'highpass', freq: 2500, at: 0.35, decay: 0.05, gain: 0.35 }); break;
      case 'dryFire': tone(s, 'sfx', { type: 'square', f0: 2200, decay: 0.02, gain: 0.15 }); break;
      case 'carWrecked': case 'heliCrash': boom(s, near(e)); break;
      case 'droneDown': noiseBurst(s, 'sfx', { filter: 'highpass', freq: 1500, decay: 0.3, gain: 0.5 * near(e) }); break;
      case 'roadblockSmashed': boom(s, 0.6); break;
      case 'wantedUp': STINGS.star(s); break;
      case 'heatLost': STINGS.calm(s); break;
      case 'busted': case 'flatlined': case 'missionFailed': case 'fareLost': case 'raceLost': STINGS.failed(s); break;
      case 'missionPassed': case 'exportListDone': STINGS.passed(s); break;
      case 'raceFinished': (e.place === 1 ? STINGS.passed : STINGS.chime)(s); break;
      case 'fareDone': case 'exported': case 'shopBought': case 'resprayed': STINGS.cash(s); break;
      case 'pickup': case 'raceCheckpoint': STINGS.chime(s); break;
      case 'posterTorn': noiseBurst(s, 'sfx', { filter: 'highpass', freq: 2500, sweepTo: 6000, attack: 0.01, decay: 0.35, gain: 0.45 }); STINGS.cash(s); break;
      case 'raceStart': [0, 1, 2].forEach((i) => tone(s, 'sfx', { type: 'square', f0: 660, at: i, decay: 0.16, gain: 0.16 })); break;
      case 'raceGo': STINGS.go(s); break;
      case 'repLevel': STINGS.level(s); break;
      case 'taxiDuty': case 'fareWaiting': case 'shopOpen': STINGS.beep(s); break;
      case 'fareAboard': STINGS.ping(s); break;
      default: break;
    }
  }
}

// The phone: a ping for a new text, a ring while a call connects.
export function phoneSounds(s, phone, memo) {
  if (!s.ready()) return;
  if (phone.texts.length !== memo.texts || phone.texts.at(-1)?.time !== memo.last) {
    if (memo.texts !== undefined) STINGS.ping(s);
    memo.texts = phone.texts.length;
    memo.last = phone.texts.at(-1)?.time;
  }
  if (phone.call && phone.call !== memo.call) {
    memo.call = phone.call;
    [0, 0.45].forEach((at) => { tone(s, 'sfx', { type: 'sine', f0: 880, at, decay: 0.3, gain: 0.14 }); tone(s, 'sfx', { type: 'sine', f0: 1100, at, decay: 0.3, gain: 0.1 }); });
  }
}
