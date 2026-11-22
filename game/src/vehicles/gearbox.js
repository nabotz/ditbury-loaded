// The five-speed box every car in Ditbury drives through: which gear a speed sits in and how far
// the revs have climbed in it. The engine note (audio/engine-sound.js) is pitched by these revs,
// and the car panel on the HUD shows the gear ("G4", "R" in reverse, "N" at a standstill).

const GEARS = [0, 0.16, 0.32, 0.52, 0.74, 1.01]; // share of top speed where each gear runs out
export const IDLE = 0.18; // the revs at a standstill

// Revs 0..1 and the gear at a forward speed for a car with top speed `top`.
export function revsAt(speed, top) {
  const v = Math.min(1, Math.abs(speed) / top);
  let gear = 1;
  while (gear < GEARS.length - 1 && v > GEARS[gear]) gear++;
  const t = Math.min(1, (v - GEARS[gear - 1]) / (GEARS[gear] - GEARS[gear - 1]));
  // first gear climbs from idle; every later gear picks up at 45% revs after the change
  return { gear, revs: gear === 1 ? IDLE + (1 - IDLE) * t : 0.45 + 0.55 * t };
}

// What the dash says: R backing up, N rolling to a stop, G1 to G5 otherwise.
export function gearLabel(car) {
  if (car.forward < -0.6) return 'R';
  if (Math.abs(car.forward) < 0.4 && !(car.controls?.throttle > 0)) return 'N';
  return `G${revsAt(car.forward, car.spec.top).gear}`;
}
