// Getting in and out of cars with F: walk to the driver's door, climb in, and climb out on the
// kerb side when the driver's side is blocked. Occupied cars hand over to carjack.js.
import { emit } from '../core/game-state.js';
import { groundHeight, SEA_LEVEL } from '../world/ground.js';
import { FOOT } from '../player/on-foot.js';

export const DOOR_REACH = 3.4;
const ENTER_TIME = 0.55;

// The driver sits on the left; the door is half a metre outside the car's left flank.
export function doorPoint(car, side = 1) {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const out = car.spec.width / 2 + 0.55;
  const ahead = 0.3;
  return { x: car.x + fx * ahead + fz * out * side, z: car.z + fz * ahead - fx * out * side };
}

export function findCarToEnter(p, fleet) {
  let best = null;
  let bestD = DOOR_REACH;
  for (const car of fleet.cars) {
    if (car.driver === 'player' || Math.hypot(car.vx, car.vz) > 5) continue;
    for (const side of [1, -1]) {
      const d = doorPoint(car, side);
      const dist = Math.hypot(d.x - p.x, d.z - p.z);
      if (dist < bestD) { best = car; bestD = dist; }
    }
  }
  return best;
}

export function startEntering(state, car, duration = ENTER_TIME, jacking = false) {
  const p = state.player;
  p.mode = 'entering';
  p.enterCar = car;
  p.enterTimer = 0;
  p.enterDuration = duration;
  p.jacking = jacking;
  p.vx = p.vz = 0;
}

export function stepEnterExit(state, input, fleet, world, dt) {
  const p = state.player;
  if (p.mode === 'entering') {
    const car = p.enterCar;
    const door = car.spec.boat ? { x: car.x, z: car.z } : doorPoint(car); // into a boat: step down onto the deck
    p.enterTimer += dt;
    const k = Math.min(1, dt * 10);
    p.x += (door.x - p.x) * k;
    p.z += (door.z - p.z) * k;
    p.heading = car.heading;
    p.gait = 0.6;
    p.phase += dt * 6;
    // a carjack: halfway through, the driver comes out while Andrei is still standing in the door
    if (p.jacking && !car.pulledOut && p.enterTimer >= p.enterDuration * 0.5) {
      car.pulledOut = true;
      emit(state, 'driverPulled', { car });
    }
    if (p.enterTimer >= p.enterDuration) {
      p.mode = 'car';
      p.car = car;
      car.driver = 'player';
      car.controls.handbrake = false;
      car.controls.brake = 0;
      emit(state, 'enterCar', { car, jacked: p.jacking });
    }
    return;
  }
  if (p.mode === 'car' && input.tapped('enterExit')) exitCar(state, world);
}

// Somewhere dry to step off a boat: the pier deck, the quay or the beach, within a few metres.
function landingSpot(car, world) {
  for (const r of [2.2, 3.4, 4.8, 6.4]) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const x = car.x + Math.sin(a) * r;
      const z = car.z + Math.cos(a) * r;
      if (groundHeight(x, z) >= SEA_LEVEL - 0.3 && !world.collision.resolveCircle(x, z, FOOT.radius)) return { x, z };
    }
  }
  return null;
}

// Out of the driver's seat. Out of a boat only where there is somewhere to stand (Andrei never
// learned to swim), unless `force` (a respawn moves him anyway). Returns whether he got out.
export function exitCar(state, world, force = false) {
  const p = state.player;
  const car = p.car;
  let spot = null;
  if (car.spec.boat) {
    spot = landingSpot(car, world);
    if (!spot && !force) {
      emit(state, 'tooDeep', { car });
      return false;
    }
  }
  for (const side of [1, -1]) {
    if (spot) break;
    const d = doorPoint(car, side);
    if (!world.collision.resolveCircle(d.x, d.z, FOOT.radius)) { spot = d; break; }
  }
  spot ??= doorPoint(car, 1);
  car.driver = null;
  car.controls.throttle = 0;
  car.siren = false;
  p.mode = 'foot';
  p.car = null;
  p.x = spot.x;
  p.z = spot.z;
  p.y = groundHeight(p.x, p.z);
  p.vx = car.vx * 0.4;
  p.vz = car.vz * 0.4;
  p.heading = car.heading + Math.PI / 2;
  emit(state, 'exitCar', { car });
  return true;
}
