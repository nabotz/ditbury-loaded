// Carjacking: F at an occupied car that is stopped or crawling. The driver stamps on the brake,
// Andrei yanks the door open and, halfway through the pull, drags the driver out onto the tarmac
// beside him; then he drops into the seat. The victim gets up and runs; anyone watching scatters,
// and a witness may call it in (see crimes.js). A Glide robotaxi has nobody to pull out: it locks
// its doors too late and reports its own hijacking.
import { emit } from '../core/game-state.js';
import { doorPoint, startEntering } from './enter-exit.js';
import { addPersonAt, scarePeople } from '../ai/pedestrians.js';

export const CARJACK = { maxSpeed: 4.5, pullTime: 0.95, robotTime: 0.6, throwOut: 2.4, throwUp: 2.2 };

export function canCarjack(car) {
  return (car.driver === 'ai' || car.driver === 'held') && Math.hypot(car.vx, car.vz) < CARJACK.maxSpeed;
}

export function startCarjack(state, car) {
  car.ai = null;
  car.driver = 'held';
  car.pulledOut = false;
  Object.assign(car.controls, { throttle: 0, brake: 1, steer: 0, handbrake: true });
  startEntering(state, car, car.spec.robot ? CARJACK.robotTime : CARJACK.pullTime, true);
}

// Halfway through the pull (enter-exit.js sends 'driverPulled'): the driver is thrown out past
// Andrei's elbow and lands on the tarmac a step behind the open door, so the two never share a spot.
export function pullDriverOut(state, car, crowd) {
  if (car.spec.robot) return;
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const door = doorPoint(car);
  // outwards from the driver's side is (fz, -fx); back along the car is (-fx, -fz)
  const victim = addPersonAt(crowd, door.x + fz * 0.7 - fx * 0.9, door.z - fx * 0.7 - fz * 0.9, car.heading + Math.PI / 2, 'knocked');
  victim.vx = fz * CARJACK.throwOut - fx * 0.6;
  victim.vz = -fx * CARJACK.throwOut - fz * 0.6;
  victim.vy = CARJACK.throwUp;
  victim.threat = { x: car.x, z: car.z };
  scarePeople(crowd, car.x, car.z, 20, 7);
  emit(state, 'carjack', { car, victim, x: car.x, z: car.z });
}

// Called when Andrei is in the seat. The driver is already out; a pull cut shorter than half its
// time (it never is today) still puts them on the road.
export function finishCarjack(state, car, crowd) {
  state.stats.carsStolen++;
  if (car.spec.robot) {
    scarePeople(crowd, car.x, car.z, 20, 7);
    emit(state, 'hijack', { car, x: car.x, z: car.z });
    return;
  }
  if (!car.pulledOut) {
    car.pulledOut = true;
    pullDriverOut(state, car, crowd);
  }
}
