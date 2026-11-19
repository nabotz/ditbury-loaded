// Hitscan ballistics shared by Andrei and the DPD. A shot is a ray from the muzzle that stops at
// the first thing it meets: a person (an upright capsule; above the shoulders is a headshot), a
// car (a box up to its roof, which is why a cruiser works as cover), a wall or the ground.
// Shotgun pellets are separate rays. Every shot is logged in state.shots for the tracers.

export const SHOT_LOG_SECONDS = 0.2;

// The result of the last cast, reused so firing allocates nothing.
const hit = { kind: 'none', t: 0, x: 0, y: 0, z: 0, ref: null, group: null, car: null, part: 'body' };

// Where along the ray (in metres) it enters an upright capsule standing at (px, py, pz).
function capsuleT(ox, oy, oz, dx, dy, dz, hxz, px, py, pz, r, h, best) {
  if (hxz < 1e-9) return Infinity;
  const tc = ((px - ox) * dx + (pz - oz) * dz) / hxz; // closest approach on the ground plane
  if (tc < 0) return Infinity;
  const cx = ox + dx * tc - px;
  const cz = oz + dz * tc - pz;
  const d2 = cx * cx + cz * cz;
  if (d2 > r * r) return Infinity;
  const t = Math.max(0, tc - Math.sqrt((r * r - d2) / hxz));
  if (t >= best) return Infinity;
  const y = oy + dy * t - py;
  if (y >= 0 && y <= h) return t;
  const yc = oy + dy * tc - py; // a steep shot can enter through the top of the head
  return yc >= 0 && yc <= h && tc < best ? tc : Infinity;
}

// How tall a car is at `a` metres along its length: full height over the cabin, lower over the
// bonnet and boot, so a shot can skim across a bonnet. Vans and trucks are tall all the way.
function roofAt(s, a) {
  if (s.height >= 1.9 || Math.abs(a) < s.length * 0.26) return s.height;
  return s.height * 0.66;
}

// Where along the ray it enters a car: its box in the car's frame, checked against the roof line
// where the ray enters and halfway through.
function carT(ox, oy, oz, dx, dy, dz, car, best) {
  const s = car.spec;
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const rx = ox - car.x;
  const rz = oz - car.z;
  const oa = rx * fx + rz * fz;
  const ob = -rx * fz + rz * fx;
  const da = dx * fx + dz * fz;
  const db = -dx * fz + dz * fx;
  let t0 = 0;
  let t1 = best;
  for (const [o, d, half] of [[oa, da, s.length / 2], [ob, db, s.width / 2]]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) > half) return Infinity;
      continue;
    }
    let ta = (-half - o) / d;
    let tb = (half - o) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return Infinity;
  }
  for (const t of [t0, (t0 + t1) / 2]) {
    const y = oy + dy * t - car.y;
    if (y >= 0.1 && y <= roofAt(s, oa + da * t)) return t;
  }
  return Infinity;
}

// Where (0..1 of the range) a shot meets a wall. The walls are a plan of boxes, so a bullet fired
// upwards walks on past every wall that is lower than itself by the time it gets there: a drone
// or DPD Air One over the rooftops can be hit from the street.
function wallFraction(collision, ox, oy, oz, dx, dy, dz, range) {
  const x1 = ox + dx * range;
  const z1 = oz + dz * range;
  let height = 0.9;
  let t = collision.raycast(ox, oz, x1, z1, height);
  for (let i = 0; i < 6 && dy > 0.02 && t < 1; i++) {
    const y = oy + dy * range * t; // the bullet's height where it reaches that wall
    if (y <= height + 0.05) break;
    height = y;
    const next = collision.raycast(ox, oz, x1, z1, height);
    if (next <= t + 1e-6) break; // that wall stands taller than the bullet: a real hit
    t = next;
  }
  return t;
}

// Casts one shot of `range` metres along the unit direction (dx, dy, dz). `shooter` is never hit
// by its own bullet (Andrei's state, an officer, or the car he is sitting in).
export function castShot(sim, ox, oy, oz, dx, dy, dz, range, shooter, shooterCar = null) {
  let best = range;
  hit.kind = 'none';
  hit.ref = hit.group = hit.car = null;
  const wall = wallFraction(sim.world.collision, ox, oy, oz, dx, dy, dz, range);
  if (wall < 1) { best = wall * range; hit.kind = 'wall'; }
  if (dy < -1e-4) {
    const tg = (oy - 0.15) / -dy;
    if (tg < best) { best = tg; hit.kind = 'ground'; }
  }
  const hxz = dx * dx + dz * dz;
  for (const group of sim.shootables) {
    for (const ref of group.list) {
      if (ref === shooter || !group.canHit(ref)) continue;
      if (Math.abs(ref.x - ox) > best + 2 || Math.abs(ref.z - oz) > best + 2) continue;
      const t = capsuleT(ox, oy, oz, dx, dy, dz, hxz, ref.x, ref.y + group.lift(ref), ref.z, group.radius, group.height(ref), best);
      if (t >= best) continue;
      best = t;
      hit.kind = 'person';
      hit.ref = ref;
      hit.group = group;
      hit.part = oy + dy * t - ref.y - group.lift(ref) > group.headAt(ref) ? 'head' : 'body';
    }
  }
  for (const car of sim.fleet.cars) {
    if (car === shooterCar) continue;
    if (Math.abs(car.x - ox) > best + 4 || Math.abs(car.z - oz) > best + 4) continue;
    const t = carT(ox, oy, oz, dx, dy, dz, car, best);
    if (t >= best) continue;
    best = t;
    hit.kind = 'car';
    hit.car = car;
    hit.ref = hit.group = null;
  }
  hit.t = best;
  hit.x = ox + dx * best;
  hit.y = oy + dy * best;
  hit.z = oz + dz * best;
  return hit;
}

// A direction inside a cone of `spreadDeg` around (dx, dy, dz), drawn from the seeded rng so a
// replayed fight lands the same pellets.
const dir = { x: 0, y: 0, z: 0 };
export function spreadDirection(dx, dy, dz, spreadDeg, rng) {
  const theta = (spreadDeg * Math.PI / 180) * Math.sqrt(rng.next());
  const phi = rng.next() * Math.PI * 2;
  // two axes across the shot: a level one, a = (-dz, 0, dx), and b = d x a
  let ax = -dz;
  let az = dx;
  const al = Math.hypot(ax, az) || 1;
  ax /= al; az /= al;
  const bx = dy * az;
  const by = dz * ax - dx * az;
  const bz = -dy * ax;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  dir.x = dx * c + (ax * Math.cos(phi) + bx * Math.sin(phi)) * s;
  dir.y = dy * c + by * Math.sin(phi) * s;
  dir.z = dz * c + (az * Math.cos(phi) + bz * Math.sin(phi)) * s;
  const l = Math.hypot(dir.x, dir.y, dir.z);
  dir.x /= l; dir.y /= l; dir.z /= l;
  return dir;
}

// Damage after distance: full up to the weapon's falloff, then down to 40% at its range.
export function damageAt(weapon, distance, part) {
  const far = Math.max(0, distance - weapon.falloff) / Math.max(1, weapon.range - weapon.falloff);
  const base = weapon.damage * (1 - 0.6 * Math.min(1, far));
  return part === 'head' ? base * weapon.headshot : base;
}

// Tracers and impact puffs read this log; old entries are dropped as new shots come in.
export function logShot(state, ox, oy, oz, h, by) {
  const shots = state.shots;
  while (shots.length && state.time - shots[0].time > SHOT_LOG_SECONDS) shots.shift();
  shots.push({ time: state.time, by, kind: h.kind, part: h.part, x0: ox, y0: oy, z0: oz, x1: h.x, y1: h.y, z1: h.z });
}
