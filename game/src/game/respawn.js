// What happens after a BOOKED or FLATLINED card: the bill, the wanted level wiped, the police sent
// home, and Andrei back on his feet outside the precinct or the hospital.
import { blockCentre, BLOCK_HALF } from '../world/road-network.js';
import { clearWanted } from '../systems/wanted.js';
import { dismissPolice } from '../ai/police.js';
import { exitCar } from '../vehicles/enter-exit.js';

export const PRECINCT = { name: 'DPD Precinct 4', x: blockCentre(3), z: blockCentre(3) + BLOCK_HALF - 2, heading: 0 };
export const HOSPITAL = { name: 'Ditbury General', x: blockCentre(6), z: blockCentre(5) - BLOCK_HALF + 2, heading: Math.PI };
export const BAIL = 500;
export const HOSPITAL_BILL = 300;

// Fills in the card's lines and returns what to do when it closes.
export function settleOutcome(sim, kind) {
  const { state } = sim;
  const charges = state.wanted.charges.slice(0, 3).join(' · ') || 'Being in the wrong place';
  const fee = Math.min(state.money, kind === 'booked' ? BAIL : HOSPITAL_BILL);
  state.money -= fee;
  if (kind === 'booked') state.stats.timesBooked++;
  else state.stats.timesFlatlined++;
  const place = kind === 'booked' ? PRECINCT : HOSPITAL;
  const details = kind === 'booked'
    ? [`Charges: ${charges}`, `Bail paid: -$${fee}`, `Released at ${place.name}`]
    : [`Hospital bill: -$${fee}`, `Discharged from ${place.name}`, 'Wanted level cleared'];
  return {
    details,
    respawn() {
      const p = state.player;
      if (p.mode === 'car') exitCar(state, sim.world);
      p.mode = 'foot';
      p.x = place.x;
      p.z = place.z;
      p.heading = place.heading;
      p.vx = p.vz = 0;
      p.health = 100;
      p.down = 0;
      clearWanted(state, false);
      dismissPolice(sim.police, sim.fleet);
    },
  };
}
