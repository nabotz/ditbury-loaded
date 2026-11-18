// Hot cars. Every car Andrei takes that is not his own goes on the DPD's list once its owner has
// had time to report it (forty seconds' grace). Glide robotaxis film every plate they pass: each
// one that films a car on the list has an even chance of matching it, and a match is a star and a
// feed card naming the snitch. A SprayDay respray (systems/respray.js) takes a car off the list.
import { reportCrime } from './crimes.js';
import { isRobotaxi } from '../ai/robotaxis.js';
import { emit } from '../core/game-state.js';

export const HOT = { grace: 40, sight: 28, chance: 0.5 };

// Returns true when this is a new theft (the car was not on the list yet).
export function markHot(car, time) {
  if (car.owned || car.hot) return false;
  car.hot = true;
  car.hotSince = time;
  car.filmedBy = [];
  return true;
}

export const plateFlagged = (car, time) => car.hot && time - car.hotSince >= HOT.grace;

export function stepHotCars(sim) {
  const { state, traffic, world } = sim;
  const p = state.player;
  if (p.mode !== 'car' || !plateFlagged(p.car, state.time)) return;
  const car = p.car;
  for (const taxi of traffic.drivers) {
    if (!isRobotaxi(taxi) || car.filmedBy.includes(taxi.id)) continue;
    if (Math.hypot(taxi.x - car.x, taxi.z - car.z) > HOT.sight) continue;
    if (world.collision.raycast(taxi.x, taxi.z, car.x, car.z, 1.2) < 0.999) continue;
    car.filmedBy.push(taxi.id);
    if (sim.rng.next() >= HOT.chance) continue;
    reportCrime(state, 'plateMatch', car.x, car.z, true, sim.rng);
    emit(state, 'plateMatch', { car, taxi });
  }
}
