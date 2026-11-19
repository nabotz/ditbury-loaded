// What counts as a crime in Ditbury and who notices. Crimes in front of the police raise the
// wanted level at once; crimes in front of ordinary people may be phoned in a few seconds later,
// but only if someone was actually there to see. While Andrei is already wanted, small crimes
// stack only up to their `cap`, and the same crime repeated within `every` seconds is one crime:
// a burst from the Wasp SMG is not thirty charges.
import { addWantedStar } from './wanted.js';

export const CRIMES = {
  hitPedestrian: { stars: 1, label: 'Hit and run', witnessCall: 0.7, cap: 2, every: 4 },
  carjack: { stars: 1, label: 'Vehicle theft', witnessCall: 0.55, cap: 2 },
  hijackRobotaxi: { stars: 1, minStars: 1, label: 'Hijacked a robotaxi (it called it in)', cap: 2 },
  plateMatch: { stars: 1, label: 'Plate match: filmed by a Glide robotaxi', cap: 1, every: 60 },
  stealPoliceCar: { stars: 1, minStars: 2, label: 'Stole a DPD cruiser' },
  ramPolice: { stars: 1, minStars: 1, label: 'Ramming a patrol car' },
  hitOfficer: { stars: 1, minStars: 2, label: 'Assaulting an officer', every: 6 },
  assault: { stars: 1, label: 'Assault', witnessCall: 0.6, cap: 2, every: 6 },
  gunfire: { stars: 1, label: 'Shots fired in public', witnessCall: 0.7, cap: 2, every: 12 },
  shootCivilian: { stars: 1, minStars: 2, label: 'Shooting a civilian', witnessCall: 1, cap: 3, every: 6 },
  shootOfficer: { stars: 0, minStars: 3, label: 'Shooting at the DPD' },
  downOfficer: { stars: 1, minStars: 3, label: 'Officer down', cap: 4, every: 25 },
  downDrone: { stars: 1, minStars: 4, label: 'Shot down a DitburyOS drone', cap: 5, every: 15 },
  downHelicopter: { stars: 0, minStars: 5, label: 'Shot down DPD Air One' },
  crashRoadblock: { stars: 1, minStars: 4, label: 'Smashed a DPD roadblock', cap: 5, every: 20 },
};

// `policeSaw` is true when a unit was close enough to see it happen, `bystanders` when anyone
// else was. Returns how it went: 'seen', 'called' (a witness will phone it in), 'unseen' or
// 'repeat'.
export function reportCrime(state, id, x, z, policeSaw, rng, bystanders = true) {
  const crime = CRIMES[id];
  const w = state.wanted;
  if (state.time - (w.lastCrime[id] ?? -99) < (crime.every ?? 0)) return 'repeat';
  w.lastCrime[id] = state.time;
  if (policeSaw || w.stars > 0) {
    const add = w.stars > 0 && crime.cap ? Math.max(0, Math.min(crime.stars, crime.cap - w.stars)) : crime.stars;
    addWantedStar(state, add, crime.label, x, z, crime.minStars ?? 0);
    return 'seen';
  }
  if (bystanders && rng.next() < (crime.witnessCall ?? 1)) {
    w.calls.push({ at: state.time + 4 + rng.next() * 4, reason: crime.label, x, z });
    return 'called';
  }
  return 'unseen';
}
