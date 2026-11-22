// One-shot sounds for what just happened this step, read from the same events the feed reads:
// each gun fires its own recorded report (the Bayline 9's crack, the Wasp's snap, the Breaker
// 12's boom), crashes crunch by impact, cars explode, horns honk, doors thunk, punches land,
// posters rip and drones spark out of the sky. Far sounds are quieter and duller. The story and
// the side activities get short synthesised stings: mission passed, a star gained, checkpoint
// chimes, the race countdown, cash.
import { tone, noiseBurst, distanceGain } from './sound-engine.js';
import { playSample, distanceCutoff, wobble } from './sample-bank.js';

// Andrei's own gun is loudest and brightest; anyone else's falls off with distance.
const GUN_SAMPLES = { pistol: 'pistol', smg: 'smg', shotgun: 'shotgun' };
const GUN_LEVEL = { pistol: 0.75, smg: 0.6, shotgun: 0.95 };

function gunshot(s, weapon, g) {
  const kind = GUN_SAMPLES[weapon] ?? 'pistol';
  playSample(s, 'sfx', kind, { gain: GUN_LEVEL[kind] * g, rate: wobble(0.05), cutoff: distanceCutoff(g) });
}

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

// A car goes up once, whether bullets or a crash finished it.
const blownUp = new WeakSet();
function blowUp(s, car, g) {
  if (!car || blownUp.has(car)) return;
  blownUp.add(car);
  playSample(s, 'sfx', 'explosion', { gain: g, rate: wobble(0.05), cutoff: distanceCutoff(g) });
}

function crash(s, impact, g) {
  const heavy = impact > 9;
  playSample(s, 'sfx', heavy ? 'crash-heavy' : 'crash-light', {
    gain: Math.min(1, 0.25 + impact / 16) * g, rate: wobble(0.06), cutoff: distanceCutoff(g),
  });
}

export function playEventSounds(s, events, listener) {
  if (!s.ready()) return;
  const near = (e) => (e.x === undefined ? 1 : distanceGain(listener, e.x, e.z));
  for (const e of events) {
    switch (e.type) {
      case 'gunshot': gunshot(s, e.weapon, e.byPlayer ? 1 : near(e) * 0.85); break;
      case 'crash':
        crash(s, e.impact, near(e));
        for (const c of [e.car, e.other]) if (c && c.health <= 0 && !c.spec.boat) blowUp(s, c, near(e));
        break;
      case 'honk': playSample(s, 'sfx', 'horn', { gain: 0.45 * near(e), rate: wobble(0.08) }); break;
      // a car into a person is a dull body thump; a fist is the same thump, brighter
      case 'pedHit': case 'officerHit': playSample(s, 'sfx', 'punch', { gain: 0.8 * near(e), rate: 0.8 * wobble(0.05), cutoff: 2500 }); break;
      case 'personHit': if (e.how === 'punch') playSample(s, 'sfx', 'punch', { gain: 0.85 * near(e), rate: wobble(0.07) }); break;
      case 'enterCar': case 'exitCar': playSample(s, 'sfx', 'door', { gain: 0.6, rate: wobble(0.04) }); break;
      case 'reloading': playSample(s, 'sfx', 'reload', { gain: 0.55 }); break;
      case 'dryFire': tone(s, 'sfx', { type: 'square', f0: 2200, decay: 0.02, gain: 0.15 }); break;
      case 'carWrecked': blowUp(s, e.car, near(e)); break;
      case 'heliCrash': playSample(s, 'sfx', 'explosion', { gain: near(e), rate: 0.85, cutoff: distanceCutoff(near(e)) }); break;
      case 'droneDown': playSample(s, 'sfx', 'drone-down', { gain: 0.7 * near(e), rate: wobble(0.06) }); break;
      case 'roadblockSmashed': playSample(s, 'sfx', 'crash-heavy', { gain: 0.9 }); break;
      case 'wantedUp': STINGS.star(s); break;
      case 'heatLost': STINGS.calm(s); break;
      case 'busted': case 'flatlined': case 'missionFailed': case 'fareLost': case 'raceLost': STINGS.failed(s); break;
      case 'missionPassed': case 'exportListDone': STINGS.passed(s); break;
      case 'raceFinished': (e.place === 1 ? STINGS.passed : STINGS.chime)(s); break;
      case 'fareDone': case 'exported': case 'shopBought': case 'resprayed': STINGS.cash(s); break;
      case 'pickup': case 'raceCheckpoint': STINGS.chime(s); break;
      case 'posterTorn': playSample(s, 'sfx', 'rip', { gain: 0.7, rate: wobble(0.08) }); STINGS.cash(s); break;
      case 'raceStart': [0, 1, 2].forEach((i) => tone(s, 'sfx', { type: 'square', f0: 660, at: i, decay: 0.16, gain: 0.16 })); break;
      case 'raceGo': STINGS.go(s); break;
      case 'repLevel': STINGS.level(s); break;
      case 'taxiDuty': case 'fareWaiting': case 'shopOpen': STINGS.beep(s); break;
      case 'fareAboard': STINGS.ping(s); break;
      default: break;
    }
  }
}

// The phone: a ping for a new text, a ring while a call connects (with a little line hiss).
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
    noiseBurst(s, 'sfx', { filter: 'bandpass', freq: 2400, q: 1.5, at: 0.9, decay: 0.3, gain: 0.05 });
  }
}
