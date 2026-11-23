// DPD Air One, the police helicopter that joins the hunt at five stars. It flies in from the edge
// of the city, circles Andrei thirty-odd metres up with its searchlight pinned on him, and sees
// over every rooftop lower than itself; while it has him, the whole DPD knows where he is. Its
// door marksman fires one careful shot every couple of seconds (worse when Andrei is fast, worse
// through a windscreen). It takes a lot of lead to bring down: then it spins out of the sky.
import { emit } from '../core/game-state.js';
import { castShot, spreadDirection, logShot } from '../combat/ballistics.js';
import { hurtPlayer, damageCar } from '../combat/hit-reactions.js';

// Its orbit: a tight ring over a car; over a man on foot, who can shoot back, a wider ring flown
// a few metres lower.
export const HELICOPTER = {
  stars: 5, altitude: 34, orbit: 28, footAltitude: 30, footOrbit: 46, speed: 34, accel: 1.4, sight: 150, health: 220, spawnDist: 330,
  shotEvery: [1.7, 2.6], damage: 9, range: 160, aimError: { base: 0.7, perSpeed: 0.08, inCar: 0.6 },
  respawnDelay: 45, leaveAltitude: 80,
};

export const AIR_ONE_LINES = [
  'THIS IS DPD AIR ONE. STOP THE VEHICLE. OUR FUEL IS NOT CHEAP.',
  'AIR ONE TO SUSPECT: YOU ARE TRENDING. THIS IS NOT A COMPLIMENT.',
  'PULL OVER. DITBURYOS HAS ALREADY WRITTEN YOUR APOLOGY.',
  'AIR ONE HERE. WE CAN SEE YOU. WE CAN ALWAYS SEE YOU.',
  'THIS PURSUIT IS BEING LIVESTREAMED TO OUR SHAREHOLDERS.',
];

export function createHelicopter(rng) {
  return { rng, list: [], cooldown: 0, talk: 5, line: 0 };
}

// In from the edge of the map, high and fast, from the side away from the bay.
function launch(heli, p) {
  const a = heli.rng.range(Math.PI * 0.6, Math.PI * 1.4); // from the north half: the hills
  const d = HELICOPTER.spawnDist;
  heli.list.push({
    id: 0, x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, y: HELICOPTER.altitude + 20,
    vx: 0, vy: 0, vz: 0, heading: a + Math.PI, tilt: 0, bank: 0, rotor: 0,
    health: HELICOPTER.health, mode: 'hunt', sees: false, fireTimer: 3, spinRate: 0, flinch: 0,
  });
}

// One step. Returns whether Air One can see Andrei.
export function stepHelicopter(sim, dt) {
  const { state, world } = sim;
  const heli = sim.helicopter;
  const p = state.player;
  const w = state.wanted;
  heli.cooldown -= dt;
  if (!heli.list.length && w.stars >= HELICOPTER.stars && heli.cooldown <= 0) launch(heli, p);
  const h = heli.list[0];
  if (!h) return false;
  h.rotor += dt * 32;
  if (h.flinch > 0) h.flinch -= dt;
  if (h.mode === 'falling') {
    // autorotating down in a spin, nose dropping, until it hits the ground
    h.heading += h.spinRate * dt;
    h.spinRate = Math.min(6, h.spinRate + dt * 1.5);
    h.vy -= 9 * dt;
    h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt;
    h.vx *= 1 - dt * 0.4; h.vz *= 1 - dt * 0.4;
    h.tilt = Math.min(0.6, h.tilt + dt * 0.3);
    if (h.y < 1.5) {
      emit(state, 'heliCrash', { x: h.x, z: h.z });
      heli.list.length = 0;
      heli.cooldown = HELICOPTER.respawnDelay;
    }
    h.sees = false;
    return false;
  }
  if (w.stars < HELICOPTER.stars && h.mode === 'hunt') h.mode = 'leave';
  // where to fly: a circle round Andrei while it has him, else over the search zone or his last
  // known spot; leaving, straight away from him and up
  const goal = h.mode === 'leave' ? { x: h.x + (h.x - p.x), z: h.z + (h.z - p.z) } : h.sees ? p : (w.search ?? w.lastSeen);
  const orbitAngle = state.time * 0.22;
  const onFoot = p.mode === 'foot' || p.mode === 'entering';
  const r = h.mode === 'hunt' ? (onFoot ? HELICOPTER.footOrbit : HELICOPTER.orbit) : 0;
  const tx = goal.x + Math.sin(orbitAngle) * r;
  const tz = goal.z + Math.cos(orbitAngle) * r;
  const dx = tx - h.x;
  const dz = tz - h.z;
  const dist = Math.hypot(dx, dz) || 1;
  const want = Math.min(HELICOPTER.speed, dist * 0.9 + (h.sees ? Math.hypot(p.vx, p.vz) * 0.8 : 0));
  h.vx += ((dx / dist) * want - h.vx) * Math.min(1, dt * HELICOPTER.accel);
  h.vz += ((dz / dist) * want - h.vz) * Math.min(1, dt * HELICOPTER.accel);
  const cruise = onFoot ? HELICOPTER.footAltitude : HELICOPTER.altitude;
  const altitude = h.mode === 'leave' ? HELICOPTER.leaveAltitude : cruise + Math.sin(state.time * 0.7) * 1.2;
  h.vy = (altitude - h.y) * 0.8;
  h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt;
  // nose into the travel, dipped with speed; banked into the circle
  const speed = Math.hypot(h.vx, h.vz);
  if (speed > 2) h.heading = Math.atan2(h.vx, h.vz);
  h.tilt += (Math.min(0.32, speed * 0.012) - h.tilt) * Math.min(1, dt * 2);
  h.bank += ((h.mode === 'hunt' && h.sees ? 0.18 : 0) - h.bank) * Math.min(1, dt * 1.5);
  if (h.mode === 'leave') {
    if (Math.hypot(h.x - p.x, h.z - p.z) > 420) heli.list.length = 0;
    h.sees = false;
    return false;
  }
  const range = Math.hypot(p.x - h.x, p.z - h.z, p.y + 1 - h.y);
  h.sees = range < HELICOPTER.sight && world.collision.raycast(h.x, h.z, p.x, p.z, h.y - 4) >= 0.999;
  if (h.sees) {
    h.fireTimer -= dt;
    if (h.fireTimer <= 0 && !(p.dying > 0)) {
      h.fireTimer = heli.rng.range(...HELICOPTER.shotEvery);
      marksmanShot(sim, h);
    }
    heli.talk -= dt;
    if (heli.talk <= 0) {
      heli.talk = heli.rng.range(9, 14);
      emit(state, 'heliSpeech', { text: AIR_ONE_LINES[heli.line++ % AIR_ONE_LINES.length] });
    }
  }
  return h.sees;
}

// The door marksman: one aimed round at Andrei's chest (or his car's cabin).
function marksmanShot(sim, h) {
  const { state } = sim;
  const p = state.player;
  const ox = h.x;
  const oy = h.y - 1.4;
  const oz = h.z;
  let dx = p.x - ox;
  let dy = p.y + (p.mode === 'car' ? 0.9 : 1.2) - oy;
  let dz = p.z - oz;
  const dist = Math.hypot(dx, dy, dz) || 1;
  dx /= dist; dy /= dist; dz /= dist;
  const e = HELICOPTER.aimError;
  const miss = e.base + Math.hypot(p.vx, p.vz) * e.perSpeed + (p.mode === 'car' ? e.inCar : 0);
  const d = spreadDirection(dx, dy, dz, Math.atan2(miss, dist) * 180 / Math.PI, sim.helicopter.rng);
  const hit = castShot(sim, ox, oy, oz, d.x, d.y, d.z, HELICOPTER.range, h);
  logShot(state, ox, oy, oz, hit, 'police');
  if (hit.kind === 'person' && hit.ref === p) hurtPlayer(state, HELICOPTER.damage, ox, oz, 'Shot by DPD Air One');
  else if (hit.kind === 'car') damageCar(sim, hit.car, HELICOPTER.damage, ox, oz);
  emit(state, 'gunshot', { x: hit.x, z: hit.z, weapon: 'rifle', byPlayer: false });
}

// Shot down: the tail rotor is gone and it spins all the way down.
export function downHelicopter(h) {
  h.mode = 'falling';
  h.spinRate = 1.5;
  h.vy = 0;
}

export function dismissHelicopter(heli) {
  heli.list.length = 0;
  heli.cooldown = 0;
}
