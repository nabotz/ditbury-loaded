// What Andrei hears of his own wheels and feet: the engine of whatever he drives, its pitch from
// the revs of a five-speed box (the revs climb through each gear and drop at every change), a
// rougher note for the Zipline's single cylinder and a buzzing outboard on a Riptide; tyres that
// squeal when the car slides or the handbrake is on; and on foot, a footstep on each stride,
// heavier when he sprints.
import { heldVoice, steer, noiseBurst } from './sound-engine.js';

const GEARS = [0, 0.16, 0.32, 0.52, 0.74, 1.01]; // share of top speed where each gear runs out
const IDLE = 0.18;

// Revs 0..1 at a forward speed for a car with top speed `top`.
export function revsAt(speed, top) {
  const v = Math.min(1, Math.abs(speed) / top);
  let gear = 1;
  while (gear < GEARS.length - 1 && v > GEARS[gear]) gear++;
  const t = Math.min(1, (v - GEARS[gear - 1]) / (GEARS[gear] - GEARS[gear - 1]));
  // first gear climbs from idle; every later gear picks up at 45% revs after the change
  return { gear, revs: gear === 1 ? IDLE + (1 - IDLE) * t : 0.45 + 0.55 * t };
}

export function createEngineSound() {
  return { voices: null, lastPhase: 0 };
}

function voicesFor(s) {
  return {
    low: heldVoice(s, { type: 'sawtooth', freq: 60, filter: 700 }),
    high: heldVoice(s, { type: 'square', freq: 120, filter: 1200 }),
    tyres: heldVoice(s, { noise: true, filter: 2600 }),
  };
}

export function updateEngineSound(s, eng, state) {
  if (!s.ready()) return;
  eng.voices ??= voicesFor(s);
  const v = eng.voices;
  const p = state.player;
  const car = p.mode === 'car' ? p.car : null;
  const live = car && car.health > 0 && state.phase === 'play';
  if (!live) {
    steer(s, v.low, 0); steer(s, v.high, 0); steer(s, v.tyres, 0);
  } else {
    const { revs } = revsAt(car.forward, car.spec.top);
    const throttle = car.controls.throttle;
    const kind = car.spec.boat ? 'boat' : car.spec.bike ? 'bike' : 'car';
    const base = { car: 38, bike: 62, boat: 48 }[kind];
    const f = base + revs * { car: 120, bike: 190, boat: 140 }[kind];
    steer(s, v.low, 0.16 + throttle * 0.14, f, 400 + revs * 1400);
    steer(s, v.high, kind === 'bike' ? 0.09 : 0.05 + throttle * 0.05, f * (kind === 'boat' ? 2.98 : 2.01), 900 + revs * 2000);
    const slide = car.spec.boat ? 0 : Math.max(0, Math.abs(car.lateral) - 2.5) / 6 + (car.controls.handbrake && Math.abs(car.forward) > 5 ? 0.4 : 0);
    steer(s, v.tyres, Math.min(0.22, slide * 0.3), 1, 2200 + Math.min(1, slide) * 1800);
  }
  // footsteps: a stride is half a turn of the walk cycle
  if (p.mode === 'foot' && state.phase === 'play' && p.speed > 0.6) {
    const step = Math.floor(p.phase / Math.PI);
    if (step !== eng.lastPhase) noiseBurst(s, 'street', { freq: p.sprinting ? 700 : 500, decay: 0.06, gain: p.sprinting ? 0.35 : 0.22 });
    eng.lastPhase = step;
  } else eng.lastPhase = Math.floor(p.phase / Math.PI);
}
