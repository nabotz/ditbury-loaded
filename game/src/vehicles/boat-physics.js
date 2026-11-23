// Speedboat handling: the rudder needs water rushing past it, so a slow boat barely turns and a
// fast one carves; the hull slides through its turns (more on the handbrake: a power slide);
// throttle lifts the bow onto the plane; water drags it back to a stop when the throttle is off.
// Boats keep to deep water: the beach shallows, the quay, the pier and every moored hull stop
// them, with a bump and a scrape of speed.
import { SEA_LEVEL, deepWater } from '../world/ground.js';

// float: how high the hull sits above the sea; rudderSpeed: how fast the boat must go before its
// rudder bites fully.
export const BOAT = { float: 0.12, rudderSpeed: 12, turnRate: 2.2, coastDrag: 0.35, bounce: 0.35 };
export const BOAT_WATERLINE = SEA_LEVEL + BOAT.float;

export function stepBoatPhysics(car, c, dt) {
  const s = car.spec;
  const speed = Math.abs(car.forward);
  const rudder = Math.min(1, 0.22 + speed / BOAT.rudderSpeed);
  car.steerAngle += (-c.steer * s.steer - car.steerAngle) * Math.min(1, dt * 5);
  let yawTarget = car.steerAngle * rudder * BOAT.turnRate * (car.forward >= -0.5 ? 1 : -1) * (1 - speed / (s.top * 3));
  if (c.handbrake && speed > 6) yawTarget *= 1.5;
  car.yawRate += (yawTarget - car.yawRate) * Math.min(1, dt * 2.4);
  car.heading += car.yawRate * dt;

  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  let f = car.vx * fx + car.vz * fz;
  let r = car.vx * -fz + car.vz * fx;
  const before = f;
  if (c.throttle > 0) f += s.accel * c.throttle * Math.max(0, 1 - (f / s.top) ** 2) * dt;
  if (c.brake > 0) f = f > 0.5 ? f - s.brake * c.brake * dt : Math.max(-s.reverse, f - s.accel * 0.4 * c.brake * dt);
  f -= f * (Math.abs(f) * s.drag + (c.throttle ? 0 : BOAT.coastDrag)) * dt;
  r *= Math.exp(-(c.handbrake ? s.driftGrip : s.grip) * dt);
  car.vx = fx * f - fz * r;
  car.vz = fz * f + fx * r;
  car.x += car.vx * dt;
  car.z += car.vz * dt;
  car.forward = f;
  car.lateral = r;
  car.y = BOAT_WATERLINE;
  // bow up as it gets onto the plane, a kick under throttle; heeled into the turn
  const accel = (f - before) / dt;
  const plane = Math.min(1, Math.abs(f) / (s.top * 0.6));
  car.pitch += (-0.07 * plane - accel * 0.006 - car.pitch) * Math.min(1, dt * 3);
  car.roll += (Math.max(-0.16, Math.min(0.16, car.yawRate * f * 0.012)) - car.roll) * Math.min(1, dt * 3);
  car.wheelSpin += f * dt * 3; // the propeller
}

// Is a hull of radius r clear of land and of the moored boats and hulls in `obstacles` here?
function clearAt(x, z, r, obstacles) {
  for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (!deepWater(x + ox, z + oz)) return false;
  for (const b of obstacles) if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) return false;
  return true;
}

const SAMPLES = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)]);

// Bow, middle and stern against the shore and the obstacles. Returns the impact speed.
export function collideBoatWithShore(car, obstacles) {
  const s = car.spec;
  const r = s.width / 2;
  const reach = s.length / 2 - r;
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  let impact = 0;
  for (const k of [1, 0, -1]) {
    const cx = car.x + fx * reach * k;
    const cz = car.z + fz * reach * k;
    if (clearAt(cx, cz, r, obstacles)) continue;
    // which way is open water: away from the samples that are blocked
    let nx = 0;
    let nz = 0;
    for (const [sx, sz] of SAMPLES) {
      if (!clearAt(cx + sx * r * 1.5, cz + sz * r * 1.5, 0.2, obstacles)) { nx -= sx; nz -= sz; }
    }
    let n = Math.hypot(nx, nz);
    if (n < 1e-6) { nx = -car.vx; nz = -car.vz; n = Math.hypot(nx, nz) || 1; }
    nx /= n; nz /= n;
    for (let i = 0; i < 10 && !clearAt(car.x + fx * reach * k, car.z + fz * reach * k, r, obstacles); i++) {
      car.x += nx * 0.2;
      car.z += nz * 0.2;
    }
    const into = car.vx * nx + car.vz * nz;
    if (into < 0) {
      car.vx -= into * nx * (1 + BOAT.bounce);
      car.vz -= into * nz * (1 + BOAT.bounce);
      car.vx *= 0.85; car.vz *= 0.85;
      car.yawRate += k * 0.4 * Math.sign(nx * fz - nz * fx) * Math.min(1, -into / 10);
      impact = Math.max(impact, -into);
    }
  }
  return impact;
}
