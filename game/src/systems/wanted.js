// The wanted level: crimes add stars, the police response grows with each one, and heat only goes
// away by escaping. Once no unit can see Andrei, a search zone forms around where he was last
// seen; staying out of it, unseen, long enough clears the stars. Long chases escalate.
import { emit } from '../core/game-state.js';

export const WANTED_LEVELS = [
  { stars: 0, response: '', label: 'Clean' },
  { stars: 1, response: 'DPD patrol notified', label: 'Noticed' },
  { stars: 2, response: 'DPD units in pursuit', label: 'Wanted' },
  { stars: 3, response: 'DitburyOS drones inbound', label: 'Hunted' },
  { stars: 4, response: 'Roadblocks on main streets', label: 'Lockdown' },
  { stars: 5, response: 'DPD chopper overhead', label: 'Public enemy' },
];

export const HEAT = {
  searchAfter: 2.5,                   // seconds unseen before the units start searching
  tracked: 6,                         // seconds after a new star that dispatch still has a fix
  searchRadius: (stars) => 70 + stars * 28,
  evadeTime: (stars) => 4 + stars * 2.5, // seconds outside the zone, unseen, to lose the heat
  escalateAfter: 90,                 // seconds of pursuit before the next star (up to five)
};

export function createWanted() {
  return { stars: 0, seen: false, lastSeen: { x: 0, z: 0 }, unseen: 0, search: null, evade: 0, escalate: 0, chase: 0, tracked: 0, calls: [], charges: [], lastCrime: {} };
}

export function addWantedStar(state, count, reason, x, z, minStars = 0) {
  const w = state.wanted;
  const before = w.stars;
  w.stars = Math.min(5, Math.max(minStars, w.stars + count));
  w.lastSeen = { x, z };
  w.unseen = 0;
  w.search = null;
  w.evade = 0;
  w.tracked = HEAT.tracked; // dispatch knows where the crime was reported: the units drive straight there
  if (!w.charges.includes(reason)) w.charges.push(reason);
  if (w.stars !== before) {
    w.raised = { stars: w.stars, reason, at: state.time }; // the HUD's WANTED banner
    emit(state, 'wantedUp', { stars: w.stars, reason });
  }
}

// One step: `seen` says whether any unit has eyes on Andrei this step.
export function stepWanted(state, seen, dt) {
  const w = state.wanted;
  const p = state.player;
  for (let i = w.calls.length - 1; i >= 0; i--) {
    if (state.time < w.calls[i].at) continue;
    const call = w.calls.splice(i, 1)[0];
    addWantedStar(state, 1, call.reason, call.x, call.z);
    emit(state, 'witnessCall', { reason: call.reason });
  }
  if (w.stars === 0) { w.search = null; w.chase = 0; return; }
  if (w.tracked > 0) { w.tracked -= dt; seen = true; }
  w.seen = seen;
  if (seen) {
    w.lastSeen = { x: p.x, z: p.z };
    w.unseen = 0;
    w.search = null;
    w.evade = 0;
    w.chase += dt;
    w.escalate += dt;
    state.stats.bestChaseSeconds = Math.max(state.stats.bestChaseSeconds, w.chase);
    if (w.escalate > HEAT.escalateAfter && w.stars < 5) {
      w.escalate = 0;
      addWantedStar(state, 1, w.stars >= 4 ? 'Running the lockdown' : 'Evading arrest', p.x, p.z);
    }
    return;
  }
  w.unseen += dt;
  if (w.unseen < HEAT.searchAfter) return;
  w.search ??= { x: w.lastSeen.x, z: w.lastSeen.z, r: HEAT.searchRadius(w.stars) };
  const outside = Math.hypot(p.x - w.search.x, p.z - w.search.z) > w.search.r;
  w.evade = outside ? w.evade + dt : Math.max(0, w.evade - dt * 0.5);
  if (w.evade >= HEAT.evadeTime(w.stars)) clearWanted(state, true);
}

export function clearWanted(state, escaped) {
  const w = state.wanted;
  const had = w.stars;
  Object.assign(w, createWanted());
  if (escaped && had > 0) emit(state, 'heatLost', { stars: had });
}

// What the HUD shows: the stars, the response in words, flashing while they search, and the
// objective line that tells the player how to get out of it.
export function wantedView(w) {
  const level = WANTED_LEVELS[w.stars];
  const view = { stars: w.stars, response: level.response, flashing: !!w.search };
  if (!w.stars) return { view, objective: null };
  if (w.search) {
    const need = HEAT.evadeTime(w.stars);
    return { view, objective: { title: 'SEARCH ZONE', text: `Stay out of the red circle, unseen: ${w.evade.toFixed(1)} / ${need.toFixed(0)} s` } };
  }
  return { view, objective: { title: 'LOSE THE HEAT', text: 'Break line of sight, then get out of the search zone' } };
}
