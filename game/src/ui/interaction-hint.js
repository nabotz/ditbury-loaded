// What Andrei could do this frame and where it is in the world, for the floating key prompt
// (ui/interact-prompt.js): F at a car's driver door (GET IN, or CARJACK / HIJACK when it is a
// crime), E beside a Glide robotaxi that can be hailed. Null when there is nothing to do.
import { findCarToEnter, doorPoint } from '../vehicles/enter-exit.js';
import { canCarjack } from '../vehicles/carjack.js';
import { isRobotaxi, ROBOTAXI } from '../ai/robotaxis.js';
import { ditburyOffline } from '../systems/ditburyos.js';

export function interactionHint(sim) {
  const { state } = sim;
  const p = state.player;
  if (state.phase !== 'play' || p.mode !== 'foot' || p.dying > 0) return null;
  const car = findCarToEnter(p, sim.fleet);
  if (car) {
    const verb = canCarjack(car) ? (car.spec.robot ? 'HIJACK' : 'CARJACK') : car.driver ? null : 'GET IN';
    if (verb) {
      const door = doorPoint(car);
      return { key: 'F', text: `${verb} · ${car.spec.name.toUpperCase()}`, crime: verb !== 'GET IN', x: door.x, y: car.y + 1.9, z: door.z };
    }
  }
  if (sim.robotaxis.ride || state.story.retry || ditburyOffline(state.story) || sim.activities.claimsE) return null;
  for (const taxi of sim.traffic.drivers) {
    if (!isRobotaxi(taxi) || Math.hypot(taxi.vx, taxi.vz) > ROBOTAXI.hailSpeed) continue;
    if (Math.hypot(taxi.x - p.x, taxi.z - p.z) > ROBOTAXI.hailReach) continue;
    return { key: 'E', text: 'HAIL GLIDE RIDE', crime: false, x: taxi.x, y: taxi.y + 2.2, z: taxi.z };
  }
  return null;
}
