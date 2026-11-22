// DitburyOS police drones. From three stars, quadcopters lift off from the rooftops (two at three
// stars, three at four, four at five) and hunt Andrei from twelve metres up at 18 m/s. A drone
// sees over anything lower than itself, 42 m around, and lights him up with a spotlight; while one
// has him, the DPD knows where he is. It reads out DitburyOS announcements through a loudspeaker.
// Drones can be shot down (40 health): they drop out of the sky trailing sparks. Once DitburyOS
// is switched off (KILL SWITCH) none lift off again.
import { emit } from '../core/game-state.js';
import { ditburyOffline } from '../systems/ditburyos.js';

export const DRONES = {
  perStar: [0, 0, 0, 2, 3, 4], speed: 18, altitude: 12, sight: 42, health: 40,
  spawnMin: 90, spawnMax: 140, orbit: 9, talkEvery: [7, 11], respawnDelay: 6,
};

export const DRONE_LINES = [
  'CITIZEN, PLEASE HOLD STILL FOR YOUR COMPLIMENTARY ARREST.',
  'YOUR SOCIAL SCORE IS DECREASING. THANK YOU FOR YOUR PATIENCE.',
  'THIS PURSUIT IS SPONSORED BY $DITCOIN. TO THE MOON.',
  'RUNNING IS NOT A SUPPORTED FEATURE.',
  'PLEASE RATE YOUR ARREST FROM ONE TO FIVE STARS.',
];

export function createDrones(rng) {
  return { rng, list: [], cooldown: 0, talk: 4, line: 0 };
}

function launch(drones, p) {
  const a = drones.rng.range(0, Math.PI * 2);
  const d = drones.rng.range(DRONES.spawnMin, DRONES.spawnMax);
  drones.list.push({
    x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, y: DRONES.altitude + 8, vx: 0, vy: 0, vz: 0,
    health: DRONES.health, mode: 'hunt', sees: false, spin: drones.rng.range(0, 6), phase: drones.rng.range(0, 6), id: drones.list.length,
  });
}

// One step. Returns whether any drone can see Andrei.
export function stepDrones(sim, dt) {
  const { state, world } = sim;
  const drones = sim.drones;
  const p = state.player;
  const w = state.wanted;
  const want = ditburyOffline(state.story) ? 0 : DRONES.perStar[w.stars];
  const flying = drones.list.filter((d) => d.mode === 'hunt').length;
  drones.cooldown -= dt;
  if (flying < want && drones.cooldown <= 0) {
    launch(drones, p);
    drones.cooldown = 1.2;
  }
  let seen = false;
  for (let i = drones.list.length - 1; i >= 0; i--) {
    const d = drones.list[i];
    d.spin += dt * 40;
    d.phase += dt;
    if (d.mode === 'falling') {
      d.vy -= 14 * dt;
      d.y += d.vy * dt;
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      if (d.y < 0.4) { drones.list.splice(i, 1); drones.cooldown = DRONES.respawnDelay; }
      continue;
    }
    if (w.stars < 3 && d.mode === 'hunt') d.mode = 'leave';
    // the goal: Andrei while it can see him, else the search zone's centre or where he was last seen
    const goal = d.mode === 'leave' ? { x: d.x + (d.x - p.x), z: d.z + (d.z - p.z) } : d.sees ? p : (w.search ?? w.lastSeen);
    const orbit = d.mode === 'hunt' && d.sees ? DRONES.orbit : 0;
    const ox = goal.x + Math.sin(d.phase * 0.6 + d.id * 2) * orbit;
    const oz = goal.z + Math.cos(d.phase * 0.6 + d.id * 2) * orbit;
    const dx = ox - d.x;
    const dz = oz - d.z;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = Math.min(DRONES.speed, dist * 1.5);
    d.vx += ((dx / dist) * speed - d.vx) * Math.min(1, dt * 2.5);
    d.vz += ((dz / dist) * speed - d.vz) * Math.min(1, dt * 2.5);
    const altitude = d.mode === 'leave' ? 40 : DRONES.altitude + Math.sin(d.phase * 1.7) * 0.6;
    d.vy = (altitude - d.y) * 1.5;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.z += d.vz * dt;
    if (d.mode === 'leave' && d.y > 36) { drones.list.splice(i, 1); continue; }
    const range = Math.hypot(p.x - d.x, p.z - d.z, p.y + 1 - d.y);
    // blind while Charles's backdoor is open (his BLIND SPOT favour, story/phone-favours.js)
    const blind = state.time < (state.favours?.blindUntil ?? -1);
    d.sees = d.mode === 'hunt' && !blind && range < DRONES.sight && world.collision.raycast(d.x, d.z, p.x, p.z, d.y - 1) >= 0.999;
    if (d.sees) seen = true;
  }
  // the loudspeaker: one announcement every few seconds while a drone has him in its light
  drones.talk -= dt;
  if (seen && drones.talk <= 0) {
    drones.talk = drones.rng.range(...DRONES.talkEvery);
    emit(state, 'droneSpeech', { text: DRONE_LINES[drones.line++ % DRONE_LINES.length] });
  }
  return seen;
}

// Shot down: it tumbles out of the sky.
export function downDrone(drone) {
  drone.mode = 'falling';
  drone.vy = 2;
  drone.vx *= 0.4;
  drone.vz *= 0.4;
}

export function dismissDrones(drones) {
  drones.list.length = 0;
}
