// What Andrei hears of his own wheels and feet: the recorded engine loop of whatever he drives
// (a car, the Zipline 600's single cylinder, the Riptide's outboard), pitched by the revs of a
// five-speed box (the revs climb through each gear and drop at every change) and brighter on the
// throttle; a tyre-screech loop that rises when the car slides or the handbrake is on; and on
// foot, a footstep on each stride, left and right a touch apart, heavier when he sprints.
import { playSample, loopVoice, steerLoop, wobble } from './sample-bank.js';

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

// Each engine loop was recorded at a steady middle rpm: playback rate at idle and at the red line.
const ENGINE_NOTES = {
  car: { sample: 'engine', idleRate: 0.62, topRate: 1.45, level: 0.42 },
  bike: { sample: 'bike', idleRate: 0.7, topRate: 1.6, level: 0.4 },
  boat: { sample: 'outboard', idleRate: 0.7, topRate: 1.35, level: 0.42 },
};

export function createEngineSound() {
  return { voices: null, lastStep: 0 };
}

export function updateEngineSound(s, eng, state) {
  if (!s.ready()) return;
  const v = (eng.voices ??= {
    car: loopVoice('engine'), bike: loopVoice('bike'), boat: loopVoice('outboard'), tyres: loopVoice('tyres'),
  });
  const p = state.player;
  const car = p.mode === 'car' ? p.car : null;
  const live = car && car.health > 0 && state.phase === 'play';
  const kind = live ? (car.spec.boat ? 'boat' : car.spec.bike ? 'bike' : 'car') : null;
  for (const k of Object.keys(ENGINE_NOTES)) {
    if (k !== kind) { steerLoop(s, v[k], 0); continue; }
    const note = ENGINE_NOTES[k];
    const { revs } = revsAt(car.forward, car.spec.top);
    const throttle = car.controls.throttle;
    const rate = note.idleRate + (note.topRate - note.idleRate) * (revs - IDLE) / (1 - IDLE);
    steerLoop(s, v[k], note.level * (0.7 + throttle * 0.3), rate, 1400 + revs * 5000 + throttle * 3000);
  }
  const slide = live && !car.spec.boat
    ? Math.max(0, Math.abs(car.lateral) - 2.5) / 6 + (car.controls.handbrake && Math.abs(car.forward) > 5 ? 0.4 : 0)
    : 0;
  steerLoop(s, v.tyres, Math.min(0.45, slide * 0.55), 0.92 + Math.min(1, slide) * 0.16);
  // footsteps: a stride is half a turn of the walk cycle
  const step = Math.floor(p.phase / Math.PI);
  if (p.mode === 'foot' && state.phase === 'play' && p.speed > 0.6 && step !== eng.lastStep) {
    const foot = step % 2 ? 1.05 : 0.95;
    playSample(s, 'street', 'footstep', { gain: p.sprinting ? 0.55 : 0.36, rate: foot * wobble(0.05), cutoff: p.sprinting ? 0 : 6000 });
  }
  eng.lastStep = step;
}
