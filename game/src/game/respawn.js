// What happens after a BOOKED or FLATLINED card: the bill, the wanted level wiped, the police sent
// home, and Andrei back on his feet outside the precinct or the hospital. BOOKED also costs every
// gun he carried (the DPD keeps them); FLATLINED costs half his spare rounds and the vest.
import { blockCentre, BLOCK_HALF } from '../world/road-network.js';
import { clearWanted } from '../systems/wanted.js';
import { exitCar } from '../vehicles/enter-exit.js';
import { confiscateGuns, loseHalfSpare } from '../combat/weapons.js';
import { hasPerk } from '../systems/progression.js';

export const PRECINCT = { name: 'DPD Precinct 4', x: blockCentre(3), z: blockCentre(3) + BLOCK_HALF - 2, heading: 0 };
export const HOSPITAL = { name: 'Ditbury General', x: blockCentre(6), z: blockCentre(5) - BLOCK_HALF + 2, heading: Math.PI };
export const BAIL = 500;
export const HOSPITAL_BILL = 300;

// Fills in the card's lines and returns what to do when it closes.
export function settleOutcome(sim, kind) {
  const { state } = sim;
  const p = state.player;
  const charges = state.wanted.charges.slice(0, 3).join(' · ') || 'Being in the wrong place';
  const fee = Math.min(state.money, kind === 'booked' ? BAIL : HOSPITAL_BILL);
  state.money -= fee;
  let details;
  if (kind === 'booked') {
    state.stats.timesBooked++;
    const guns = confiscateGuns(p.arsenal);
    details = [`Charges: ${charges}`, `Bail paid: -$${fee}`, guns.length ? `Confiscated: ${guns.join(', ')}` : 'Confiscated: one phone charger', `Released at ${PRECINCT.name}`];
  } else {
    state.stats.timesFlatlined++;
    const rounds = loseHalfSpare(p.arsenal);
    p.armor = 0;
    details = [`Cause: ${p.deathCause ?? 'Ditbury'}`, `Hospital bill: -$${fee}`, rounds ? `Lost in the ambulance: ${rounds} rounds` : 'Wanted level cleared', `Discharged from ${HOSPITAL.name}`];
  }
  const place = kind === 'booked' ? PRECINCT : HOSPITAL;
  return {
    details,
    respawn() {
      if (p.mode === 'car') exitCar(state, sim.world, true);
      p.mode = 'foot';
      p.car = null;
      p.x = place.x;
      p.z = place.z;
      p.heading = place.heading;
      p.vx = p.vz = 0;
      p.health = 100;
      if (hasPerk(state, 5)) p.armor = Math.max(p.armor, 50); // LOCAL HERO: the nurses slip him a vest
      p.down = 0;
      p.dying = 0;
      p.flinch = 0;
      p.punch = 0;
      p.aim.raised = false;
      p.lastHurt = -99;
      clearWanted(state, false);
      sim.standDown();
    },
  };
}
