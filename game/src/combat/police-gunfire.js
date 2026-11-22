// DPD officers in a gunfight. At two stars an officer draws his Bayline 9 only while Andrei holds a
// gun or sits in a car (with fists out they still try to cuff him); from three stars they always
// shoot. Each officer gets behind the nearest car on the far side from Andrei, pops up for a short
// burst and ducks; from three stars his partner swings out wide to flank. Shots are real rays
// with an aim error that grows with range and with Andrei's speed, so cover, distance and
// running matter for both sides. The same gunfighter serves MADDOX SECURE's guards at the
// DitburyOS launch (ai/private-security.js): a `side` says whose rng, partners and name it has.
import { castShot, spreadDirection, logShot } from './ballistics.js';
import { hitPerson, hurtPlayer, damageCar } from './hit-reactions.js';
import { holdingGun } from './weapons.js';
import { groundHeight } from '../world/ground.js';
import { emit } from '../core/game-state.js';

export const GUNFIRE = {
  burst: [2, 3], burstGap: 0.38, duck: [1.4, 2.3], damage: 6, range: 55,
  coverSearch: 24, coverGap: 0.9, standOff: 14, flankAngle: 0.95, flankDist: 12, run: 5.2, walk: 2.2,
  pushAfter: 3, pushTo: 9, // seconds without sight before a shooter leaves cover, and how close he comes
  aimError: { base: 0.3, perMetre: 0.035, perSpeed: 0.1, inCar: 0.35 }, // metres off the chest
  muzzleUp: 1.55,
};

export function officersOpenFire(state) {
  const stars = state.wanted.stars;
  const p = state.player;
  if (p.dying > 0) return false;
  if (stars >= 3) return true;
  return stars >= 2 && (p.mode === 'car' || holdingGun(p.arsenal));
}

// Who is shooting: `rng` for bursts and aim, `friendly` is the target kind they never shoot
// through, `by` tags the tracer log, `cause` is the FLATLINED line, `damage` per hit, and
// `sloppy` scales the aim error (DPD training is 1).
export function gunfightSide(rng, friendly, by, cause, damage = GUNFIRE.damage, sloppy = 1) {
  return { rng, friendly, by, cause, damage, sloppy };
}

// A shooter joins the fight: a first burst after a short beat, no cover chosen yet.
export function joinGunfight(o, role, rng) {
  o.mode = 'gunfight';
  o.role = role;
  o.burstLeft = rng.int(GUNFIRE.burst[0], GUNFIRE.burst[1]);
  o.fireTimer = rng.range(0.4, 1.2);
  o.duck = 0;
  o.cover = null;
  o.coverCheck = 0;
}

export function stepPoliceGunfire(sim, dt) {
  const { state, police } = sim;
  police.gunfight ??= gunfightSide(police.rng, 'officer', 'police', 'Shot by the DPD');
  const fire = officersOpenFire(state);
  for (const o of police.officers) {
    if (o.mode === 'chase' && fire) {
      joinGunfight(o, o.side < 0 && state.wanted.stars >= 3 ? 'flank' : 'cover', police.rng);
    } else if (o.mode === 'gunfight' && !fire) {
      o.mode = 'chase';
      o.crouch = 0;
    }
    if (o.mode === 'gunfight') stepGunfighter(sim, o, dt, police.gunfight);
  }
}

// The nearest car to hide behind, re-chosen every second and a half: one with a clear view of
// Andrei over its roof (a car behind a wall is no use for shooting from).
function chooseCover(o, fleet, state, world, dt) {
  o.coverCheck -= dt;
  if (o.coverCheck > 0 && o.cover && fleet.cars.includes(o.cover)) return o.cover;
  o.coverCheck = 1.5;
  const p = state.player;
  o.cover = fleet.nearest(o.x, o.z, GUNFIRE.coverSearch, (c) => c !== p.car && Math.hypot(c.vx, c.vz) < 2
    && world.collision.raycast(c.x, c.z, p.x, p.z, 1) >= 0.999);
  return o.cover;
}

const spot = { x: 0, z: 0 };
function battlePosition(o, state, fleet, world, dt) {
  const p = state.player;
  if (o.blind > GUNFIRE.pushAfter) {
    // no sight of him for a while: leave cover and work round towards him to pistol range
    const dx = o.x - p.x;
    const dz = o.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    spot.x = p.x + (dx / d) * GUNFIRE.pushTo;
    spot.z = p.z + (dz / d) * GUNFIRE.pushTo;
    return false;
  }
  if (o.role === 'flank') {
    // out to the side of the line between Andrei and the officers, at pistol range
    const a = Math.atan2(o.homeX - p.x, o.homeZ - p.z) + o.side * GUNFIRE.flankAngle;
    spot.x = p.x + Math.sin(a) * GUNFIRE.flankDist;
    spot.z = p.z + Math.cos(a) * GUNFIRE.flankDist;
    return false;
  }
  const car = chooseCover(o, fleet, state, world, dt);
  if (car) {
    const ax = car.x - p.x;
    const az = car.z - p.z;
    const len = Math.hypot(ax, az) || 1;
    const back = Math.max(car.spec.width, car.spec.length) / 2 + GUNFIRE.coverGap;
    spot.x = car.x + (ax / len) * back + (-az / len) * o.side * 1.1;
    spot.z = car.z + (az / len) * back + (ax / len) * o.side * 1.1;
    return true;
  }
  // nothing to hide behind: hold pistol range, a step to the side
  const dx = o.x - p.x;
  const dz = o.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  spot.x = p.x + (dx / d) * GUNFIRE.standOff - (dz / d) * o.side * 2;
  spot.z = p.z + (dz / d) * GUNFIRE.standOff + (dx / d) * o.side * 2;
  return false;
}

export function stepGunfighter(sim, o, dt, side) {
  const { state, world, fleet } = sim;
  const p = state.player;
  o.homeX ??= o.x;
  o.homeZ ??= o.z;
  const sees = world.collision.raycast(o.x, o.z, p.x, p.z, 1) >= 0.999;
  o.blind = sees ? 0 : (o.blind ?? 0) + dt;
  const covered = battlePosition(o, state, fleet, world, dt);
  const away = Math.hypot(spot.x - o.x, spot.z - o.z);
  const ducking = o.duck > 0;
  if (away > 0.5) walkTo(o, spot.x, spot.z, away > 3 ? GUNFIRE.run : GUNFIRE.walk, world, fleet, dt, p);
  else o.gait = 0;
  if (away < 3 || !ducking) o.heading = Math.atan2(p.x - o.x, p.z - o.z);
  // crouched behind the car while ducking, up to shoot
  const wantCrouch = covered && away < 1.5 && ducking ? 1 : 0;
  o.crouch = (o.crouch ?? 0) + (wantCrouch - (o.crouch ?? 0)) * Math.min(1, dt * 8);
  if (ducking) { o.duck -= dt; return; }
  o.fireTimer -= dt;
  if (o.fireTimer > 0 || o.flinch > 0) return;
  const oy = o.y + GUNFIRE.muzzleUp;
  if (!sees) { o.fireTimer = 0.3; return; } // no sight: hold fire
  shootAtAndrei(sim, o, oy, side);
  o.burstLeft--;
  if (o.burstLeft > 0) { o.fireTimer = GUNFIRE.burstGap; return; }
  o.burstLeft = side.rng.int(GUNFIRE.burst[0], GUNFIRE.burst[1]);
  o.duck = side.rng.range(GUNFIRE.duck[0], GUNFIRE.duck[1]);
  o.fireTimer = 0.25;
}

function shootAtAndrei(sim, o, oy, side) {
  const { state } = sim;
  const p = state.player;
  const ty = p.y + (p.mode === 'car' ? 0.9 : 1.2);
  let dx = p.x - o.x;
  let dy = ty - oy;
  let dz = p.z - o.z;
  const dist = Math.hypot(dx, dy, dz) || 1;
  dx /= dist; dy /= dist; dz /= dist;
  const e = GUNFIRE.aimError;
  const speed = Math.hypot(p.vx, p.vz);
  const miss = (e.base + dist * e.perMetre + speed * e.perSpeed + (p.mode === 'car' ? e.inCar : 0)) * side.sloppy;
  const d = spreadDirection(dx, dy, dz, Math.atan2(miss, dist) * 180 / Math.PI, side.rng);
  const h = castShot(sim, o.x, oy, o.z, d.x, d.y, d.z, GUNFIRE.range, o);
  if (h.kind === 'person' && h.group.kind === side.friendly) return; // a partner in the line of fire: hold it
  logShot(state, o.x, oy, o.z, h, side.by);
  if (h.kind === 'person') {
    if (h.ref === p) hurtPlayer(state, side.damage * (h.part === 'head' ? 1.5 : 1), o.x, o.z, side.cause);
    else hitPerson(sim, h.ref, h.group.kind, side.damage * 2, h.part, d.x, d.z, false);
  } else if (h.kind === 'car') {
    damageCar(sim, h.car, side.damage * 0.8, o.x, o.z);
  }
  emit(state, 'gunshot', { x: o.x, z: o.z, weapon: 'pistol', byPlayer: false });
}

// Wedged against a wall on the way somewhere: a spot a few metres to one side (his own side
// first) that he can walk to and that can see `look` (Andrei), so he goes round the obstacle.
function pickDetour(o, ux, uz, world, look) {
  const tx = look.x;
  const tz = look.z;
  for (const reach of [3, 6, 10]) {
    for (const s of [o.side, -o.side]) {
      const px = o.x - uz * s * reach;
      const pz = o.z + ux * s * reach;
      if (world.collision.raycast(o.x, o.z, px, pz, 1) < 0.999) continue;
      if (world.collision.raycast(px, pz, tx, tz, 1) >= 0.999) return { x: px, z: pz, t: 3 };
    }
  }
  return null;
}

// On foot to a spot: around walls (the city grid, stepping round them when wedged, to where he
// can see `look`) and round cars (their boxes).
function walkTo(o, tx, tz, speed, world, fleet, dt, look) {
  if (o.detour) {
    o.detour.t -= dt;
    if (o.detour.t <= 0 || Math.hypot(o.detour.x - o.x, o.detour.z - o.z) < 0.6) o.detour = null;
    else { tx = o.detour.x; tz = o.detour.z; }
  }
  const dx = tx - o.x;
  const dz = tz - o.z;
  const d = Math.hypot(dx, dz) || 1e-6;
  const step = Math.min(d, speed * dt);
  const bx = o.x;
  const bz = o.z;
  o.x += (dx / d) * step;
  o.z += (dz / d) * step;
  if (o.duck <= 0 || d > 3) o.heading = Math.atan2(dx, dz);
  const hit = world.collision.resolveCircle(o.x, o.z, 0.34);
  if (hit) { o.x = hit.x; o.z = hit.z; }
  if (!o.detour && step > 0.02 && Math.hypot(o.x - bx, o.z - bz) < step * 0.3) o.detour = pickDetour(o, dx / d, dz / d, world, look);
  pushOutOfCars(o, fleet);
  o.y += (groundHeight(o.x, o.z) - o.y) * Math.min(1, dt * 12);
  o.gait = speed > 3 ? 1.7 : 0.9;
  o.phase += (speed / (speed > 3 ? 1.35 : 0.9)) * Math.PI * dt;
}

function pushOutOfCars(o, fleet) {
  for (const car of fleet.cars) {
    if (Math.abs(car.x - o.x) > 4 || Math.abs(car.z - o.z) > 4) continue;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const rx = o.x - car.x;
    const rz = o.z - car.z;
    const a = rx * fx + rz * fz;
    const b = -rx * fz + rz * fx;
    const ha = car.spec.length / 2 + 0.34;
    const hb = car.spec.width / 2 + 0.34;
    const pa = ha - Math.abs(a);
    const pb = hb - Math.abs(b);
    if (pa <= 0 || pb <= 0) continue;
    if (pa < pb) { o.x += fx * pa * Math.sign(a); o.z += fz * pa * Math.sign(a); } else { o.x += -fz * pb * Math.sign(b); o.z += fx * pb * Math.sign(b); }
  }
}
