// Hot cars. Every car Andrei takes that is not his own goes on the DPD's list once its owner has
// reported it: forty-five seconds after a carjacking (the driver is on the phone at once), two
// minutes after lifting a parked car. Glide robotaxis film the plates they pass close by; each one
// that films a car on the list may match it (three in ten), and a match is a star and a feed card
// naming the snitch. A SprayDay respray (systems/respray.js) takes a car off the list.
import { reportCrime } from './crimes.js';
import { isRobotaxi } from '../ai/robotaxis.js';
import { emit } from '../core/game-state.js';

export const HOT = { graceJacked: 45, graceParked: 120, sight: 20, chance: 0.3 };

// Returns true when this is a new theft (the car was not on the list yet).
export function markHot(car, time, jacked = false) {
  if (car.owned || car.hot) return false;
  car.hot = true;
  car.hotAt = time + (jacked ? HOT.graceJacked : HOT.graceParked);
  car.filmedBy = [];
  return true;
}

export const plateFlagged = (car, time) => car.hot && time >= car.hotAt;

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
    if (reportCrime(state, 'plateMatch', car.x, car.z, true, sim.rng) === 'seen') emit(state, 'plateMatch', { car, taxi });
  }
}
