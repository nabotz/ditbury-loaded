// Getting in and out of cars with F: walk to the driver's door, climb in, and climb out on the
// kerb side when the driver's side is blocked. Occupied cars hand over to carjack.js.
import { emit } from '../core/game-state.js';
import { groundHeight } from '../world/ground.js';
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
    const door = doorPoint(car);
    p.enterTimer += dt;
    const k = Math.min(1, dt * 10);
    p.x += (door.x - p.x) * k;
    p.z += (door.z - p.z) * k;
    p.heading = car.heading;
    p.gait = 0.6;
    p.phase += dt * 6;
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

export function exitCar(state, world) {
  const p = state.player;
  const car = p.car;
  let spot = null;
  for (const side of [1, -1]) {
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
}
