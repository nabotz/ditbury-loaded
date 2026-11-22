// Tyres: four per car, front left, front right, rear left, rear right. A DPD spike strip bursts
// the ones that roll over it; each flat costs grip, pull and top speed (car-physics.js reads
// `car.flats`), the rims throw sparks, and the car panel shows TYRES 2/4 in red until SprayDay or
// Charles's workshop puts new rubber on.

export const TYRES = { count: 4, gripLoss: 0.1, topLoss: 0.05, accelLoss: 0.07 }; // per flat: four flats keep 60% grip

// The four contact patches in the world, as [x, z] pairs: FL, FR, RL, RR.
export function wheelPoints(car) {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const rx = -fz; // right of the nose, on the ground
  const rz = fx;
  const along = car.spec.length / 2 - 0.75;
  const side = car.spec.width / 2 - 0.25;
  return [[along, -side], [along, side], [-along, -side], [-along, side]].map(([a, s]) => [car.x + fx * a + rx * s, car.z + fz * a + rz * s]);
}

// Bursts tyre `i` (0..3); false if it was flat already.
export function burstTyre(car, i) {
  car.burst ??= [false, false, false, false];
  if (car.burst[i]) return false;
  car.burst[i] = true;
  car.flats = car.burst.filter(Boolean).length;
  // flats on one side drag the car towards that side: right ones minus left ones
  car.pull = (car.burst[1] ? 1 : 0) + (car.burst[3] ? 1 : 0) - (car.burst[0] ? 1 : 0) - (car.burst[2] ? 1 : 0);
  return true;
}

export const tyresLeft = (car) => TYRES.count - (car.flats ?? 0);

// New rubber all round (a respray, Charles's repair).
export function fitNewTyres(car) {
  car.burst = null;
  car.flats = 0;
  car.pull = 0;
}

// The share of grip, acceleration and top speed the tyres still give.
export function tyreShare(car) {
  const n = car.flats ?? 0;
  return { grip: 1 - n * TYRES.gripLoss, accel: 1 - n * TYRES.accelLoss, top: 1 - n * TYRES.topLoss };
}
