// Arcade car handling shared by the player, traffic and the police: a bicycle-model yaw rate,
// grip that bleeds sideways speed (less on the handbrake, so the tail steps out), a torque curve
// that fades towards top speed, brakes, reverse and drag, then curbs, walls and car-on-car hits.
import { groundHeight } from '../world/ground.js';
import { tyreShare } from './tyres.js';

const FULL_TYRES = { grip: 1, accel: 1, top: 1 };
export const NO_CONTROLS = Object.freeze({ throttle: 0, brake: 0, steer: 0, handbrake: false });

// How firmly the tyres hold under Andrei (rated 4.99, the best driver in Ditbury): a multiple of
// each model's `grip`, how much of it is lost as a slide grows, and engine braking when he is off
// the pedals. The handbrake keeps the model's own `driftGrip`, so the tail still steps out on
// purpose; without it his car goes where the nose points instead of skating on (the first tuning
// felt like ice). Traffic and the DPD keep the looser `AI_HANDLING` their driving and the chase
// balance were tuned on.
export const HANDLING = { gripHold: 1.7, slideLoss: 0.025, engineBraking: 1.2 };
const AI_HANDLING = { gripHold: 1, slideLoss: 0.08, engineBraking: 1.2 };

export function createCar(id, type, spec, x, z, heading, paint) {
  return {
    id, type, spec, paint, x, z, y: groundHeight(x, z), heading,
    vx: 0, vz: 0, yawRate: 0, steerAngle: 0, forward: 0, lateral: 0,
    pitch: 0, roll: 0, wheelSpin: 0, health: 100, siren: false,
    driver: null, controls: { ...NO_CONTROLS }, lastHit: -9, mesh: null,
  };
}

// One fixed step of handling. `c` holds throttle 0..1, brake 0..1 (reverse when slow), steer -1
// (left) .. 1 (right) and handbrake. Burst tyres (vehicles/tyres.js) cost grip and pace, and
// after a DPD PIT manoeuvre (`car.spin` seconds left) the tyres let go and the car spins out.
export function stepCarPhysics(car, c, dt) {
  const s = car.tune ? tuned(car.spec, car.tune) : car.spec;
  const tyre = car.flats ? tyreShare(car) : FULL_TYRES;
  const spinning = car.spin > 0;
  if (spinning) car.spin -= dt;
  const speed = Math.abs(car.forward);
  const maxSteer = s.steer / (1 + speed / 20);
  car.steerAngle += (-c.steer * maxSteer - car.steerAngle) * Math.min(1, dt * 7);

  let yawTarget = (car.forward * Math.tan(car.steerAngle)) / s.wheelbase;
  if (c.handbrake && speed > 5) yawTarget *= 1.45;
  if (car.pull) yawTarget -= car.pull * 0.004 * car.forward; // a flat drags the nose its way
  const hold = spinning ? 1.1 : c.handbrake ? 4.5 : 8;
  car.yawRate += (yawTarget - car.yawRate) * Math.min(1, dt * hold);
  car.heading += car.yawRate * dt;

  // velocity in the car's new frame: the part that does not follow the nose is the slide
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  let f = car.vx * fx + car.vz * fz;
  let r = car.vx * -fz + car.vz * fx;
  const before = f;

  if (c.throttle > 0) {
    if (f < -0.5) f = Math.min(0, f + s.brake * c.throttle * dt);
    else f += s.accel * tyre.accel * c.throttle * Math.max(0, 1 - (f / (s.top * tyre.top)) ** 2) * dt;
  }
  if (c.brake > 0) {
    if (f > 0.5) f = Math.max(0, f - s.brake * c.brake * dt);
    else f = Math.max(-s.reverse, f - s.accel * 0.6 * c.brake * dt);
  }
  if (c.handbrake) f -= Math.sign(f) * Math.min(Math.abs(f), 5 * dt);
  const h = car.driver === 'player' ? HANDLING : AI_HANDLING;
  if (c.throttle === 0 && c.brake === 0) f -= Math.sign(f) * Math.min(Math.abs(f), h.engineBraking * dt);
  f -= f * Math.abs(f) * s.drag * dt;

  let grip = (c.handbrake ? s.driftGrip : s.grip * h.gripHold) * tyre.grip;
  grip /= 1 + Math.abs(r) * (c.handbrake ? 0.08 : h.slideLoss);
  if (spinning) grip *= 0.22;
  r *= Math.exp(-grip * dt);

  car.vx = fx * f - fz * r;
  car.vz = fz * f + fx * r;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.forward = f;
  car.lateral = r;

  const floor = groundHeight(car.x, car.z);
  car.y += (floor - car.y) * Math.min(1, dt * 14);
  car.wheelSpin += (f / s.wheelR) * dt;
  const accel = (f - before) / dt;
  car.pitch += (Math.max(-0.06, Math.min(0.06, -accel * 0.004)) - car.pitch) * Math.min(1, dt * 6);
  car.roll += (Math.max(-0.08, Math.min(0.08, car.yawRate * f * 0.006)) - car.roll) * Math.min(1, dt * 6);
}

// The handling of a car with Charles's workshop upgrades fitted (systems/garage-upgrades.js).
const tunedCache = new WeakMap();
function tuned(spec, tune) {
  let byTune = tunedCache.get(spec);
  if (!byTune) tunedCache.set(spec, (byTune = new Map()));
  const key = `${tune.power}|${tune.grip}`;
  let s = byTune.get(key);
  if (!s) {
    s = { ...spec, accel: spec.accel * tune.power, top: spec.top * tune.power, grip: spec.grip * tune.grip, driftGrip: spec.driftGrip * tune.grip, brake: spec.brake * tune.grip };
    byTune.set(key, s);
  }
  return s;
}

// The car as three circles along its length: what collides with walls and other cars.
export function carCircles(car, out) {
  const s = car.spec;
  const r = s.width / 2;
  const reach = s.length / 2 - r;
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  out[0] = car.x + fx * reach; out[1] = car.z + fz * reach;
  out[2] = car.x; out[3] = car.z;
  out[4] = car.x - fx * reach; out[5] = car.z - fz * reach;
  return r;
}

const circ = new Float64Array(6);
const circB = new Float64Array(6);

// Walls, fences, palms and parked props: push the car out, kill the speed into the wall, spin it
// a little when a corner clips. Returns the impact speed (m/s), 0 when nothing was hit.
export function collideCarWithCity(car, collision) {
  let impact = 0;
  const r = carCircles(car, circ);
  for (let i = 0; i < 3; i++) {
    const hit = collision.resolveCircle(circ[i * 2], circ[i * 2 + 1], r);
    if (!hit) continue;
    const dx = hit.x - circ[i * 2];
    const dz = hit.z - circ[i * 2 + 1];
    car.x += dx; car.z += dz;
    for (let j = 0; j < 3; j++) { circ[j * 2] += dx; circ[j * 2 + 1] += dz; }
    const into = car.vx * hit.nx + car.vz * hit.nz;
    if (into < 0) {
      car.vx -= into * hit.nx * 1.3;
      car.vz -= into * hit.nz * 1.3;
      car.vx *= 0.92; car.vz *= 0.92;
      impact = Math.max(impact, -into);
      if (i !== 1) car.yawRate += (i === 0 ? 1 : -1) * (hit.nx * Math.cos(car.heading) - hit.nz * Math.sin(car.heading)) * -into * 0.05;
    }
  }
  return impact;
}

// Two cars: separate them by mass and trade momentum along the contact normal.
export function collideCars(a, b) {
  const ra = carCircles(a, circ);
  const rb = carCircles(b, circB);
  let impact = 0;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      let nx = circ[i * 2] - circB[j * 2];
      let nz = circ[i * 2 + 1] - circB[j * 2 + 1];
      const d = Math.hypot(nx, nz);
      const rr = ra + rb;
      if (d >= rr || d < 1e-6) continue;
      nx /= d; nz /= d;
      const pen = rr - d;
      const ma = a.spec.mass;
      const mb = b.spec.mass;
      const wa = mb / (ma + mb);
      const wb = ma / (ma + mb);
      a.x += nx * pen * wa; a.z += nz * pen * wa;
      b.x -= nx * pen * wb; b.z -= nz * pen * wb;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (rel < 0) {
        const imp = (-(1 + 0.3) * rel) / (1 / ma + 1 / mb);
        a.vx += (imp / ma) * nx; a.vz += (imp / ma) * nz;
        b.vx -= (imp / mb) * nx; b.vz -= (imp / mb) * nz;
        a.yawRate += (i - 1) * rel * 0.02;
        b.yawRate -= (j - 1) * rel * 0.02;
        impact = Math.max(impact, -rel);
      }
      return impact;
    }
  }
  return impact;
}
