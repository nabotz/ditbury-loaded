// What counts as a crime in Ditbury and who notices. Crimes in front of the police raise the
// wanted level at once; crimes in front of ordinary people may be phoned in a few seconds later.
import { addWantedStar } from './wanted.js';

export const CRIMES = {
  hitPedestrian: { stars: 1, label: 'Hit and run', witnessCall: 0.85 },
  carjack: { stars: 1, label: 'Vehicle theft', witnessCall: 0.55 },
  stealPoliceCar: { stars: 1, minStars: 2, label: 'Stole a DPD cruiser' },
  ramPolice: { stars: 1, minStars: 1, label: 'Ramming a patrol car' },
  hitOfficer: { stars: 1, minStars: 2, label: 'Assaulting an officer' },
};

// `policeSaw` is true when a unit was close enough to see it happen.
export function reportCrime(state, id, x, z, policeSaw, rng) {
  const crime = CRIMES[id];
  const w = state.wanted;
  if (policeSaw || w.stars > 0) {
    addWantedStar(state, crime.stars, crime.label, x, z, crime.minStars ?? 0);
    return 'seen';
  }
  if (rng.next() < (crime.witnessCall ?? 1)) {
    w.calls.push({ at: state.time + 4 + rng.next() * 4, reason: crime.label, x, z });
    return 'called';
  }
  return 'unseen';
}
