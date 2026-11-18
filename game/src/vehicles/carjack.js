// Carjacking: F at an occupied car that is stopped or crawling. The driver stamps on the brake,
// Andrei yanks the door, pulls the driver out onto the tarmac and takes the wheel. The victim gets
// up and runs; anyone watching scatters, and a witness may call it in (see crimes.js). A Glide
// robotaxi has nobody to pull out: it locks its doors too late and reports its own hijacking.
import { emit } from '../core/game-state.js';
import { doorPoint, startEntering } from './enter-exit.js';
import { addPersonAt, scarePeople } from '../ai/pedestrians.js';

export const CARJACK = { maxSpeed: 4.5, pullTime: 0.95, robotTime: 0.6 };

export function canCarjack(car) {
  return (car.driver === 'ai' || car.driver === 'held') && Math.hypot(car.vx, car.vz) < CARJACK.maxSpeed;
}

export function startCarjack(state, car) {
  car.ai = null;
  car.driver = 'held';
  Object.assign(car.controls, { throttle: 0, brake: 1, steer: 0, handbrake: true });
  startEntering(state, car, car.spec.robot ? CARJACK.robotTime : CARJACK.pullTime, true);
}

// Called when Andrei is in the seat: the old driver lands beside the car.
export function finishCarjack(state, car, crowd) {
  state.stats.carsStolen++;
  scarePeople(crowd, car.x, car.z, 20, 7);
  if (car.spec.robot) {
    emit(state, 'hijack', { car, x: car.x, z: car.z });
    return;
  }
  const door = doorPoint(car);
  const victim = addPersonAt(crowd, door.x, door.z, car.heading + Math.PI / 2, 'knocked');
  victim.vx = (door.x - car.x) * 1.4;
  victim.vz = (door.z - car.z) * 1.4;
  victim.vy = 2.2;
  victim.threat = { x: car.x, z: car.z };
  emit(state, 'carjack', { car, victim, x: car.x, z: car.z });
}
