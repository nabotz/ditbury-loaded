// Ditbury's side activities, between story jobs: HUMAN TAXI fares, STREET RACES, CHARLES'S
// EXPORT LIST and PRESTON POSTERS, plus the two counters where the cash turns into gear:
// RICOCHET RICK'S gun shop on the docks and CHARLES'S WORKSHOP in the yard. One step runs them
// all (and decides who gets this step's E); one view says what the HUD, the radar, the map and
// the floating key prompt show of them.
import { createHumanTaxi, stepHumanTaxi, humanTaxiView, goOffDuty, TAXI_RANKS } from './human-taxi.js';
import { createStreetRaces, stepStreetRaces, streetRaceView, raceAtStart, canStartRace, startRace, startRing, endRace, STREET_RACES } from './street-races.js';
import { createExportList, stepExportList, wanted as onExportList, EXPORT_LIST } from './export-list.js';
import { createPosters, stepPrestonPosters, posterInReach, posterBlips } from './preston-posters.js';
import { RICK, rickRows, buyFromRick } from '../systems/weapon-shop.js';
import { WORKSHOP, workshopRows, buyUpgrade, applyTune } from '../systems/garage-upgrades.js';
import { createRng } from '../core/seeded-rng.js';
import { emit } from '../core/game-state.js';

export const SIDE_ACTIVITIES = ['HUMAN TAXI', 'STREET RACES', 'EXPORT LIST', 'PRESTON POSTERS'];

// The two shop counters: where to stand, what they sell, how to buy.
function counters(city) {
  return {
    rick: { id: 'rick', ...RICK, at: city.landmarks.gunShop.door, reach: 2.6, onFoot: true, rows: rickRows, buy: buyFromRick },
    workshop: { id: 'workshop', ...WORKSHOP, at: city.landmarks.towYard.garage, reach: 6.5, onFoot: false, rows: workshopRows, buy: buyUpgrade },
  };
}

export function createActivities(sim, seed) {
  const { world, fleet } = sim;
  return {
    taxi: createHumanTaxi(createRng(seed * 53 + 41)),
    races: createStreetRaces(),
    exports: createExportList(world.city.landmarks.towYard, fleet),
    posters: createPosters(world.city),
    counters: counters(world.city),
    shop: null, // the counter whose menu is open
    claimsE: false, // an activity wants E here (the robotaxi hail stands back)
  };
}

// The counter Andrei can use from where he is (on foot at Rick's hatch; on foot or stopped in a
// car at the workshop door, unless the car is one Charles is buying for export).
function counterInReach(sim) {
  const { state } = sim;
  const p = state.player;
  if (p.dying > 0 || (p.mode !== 'foot' && p.mode !== 'car')) return null;
  for (const c of Object.values(sim.activities.counters)) {
    if (Math.hypot(p.x - c.at.x, p.z - c.at.z) > c.reach) continue;
    if (p.mode === 'car' && (c.onFoot || Math.abs(p.car.forward) > 2 || onExportList(state, p.car))) continue;
    return c;
  }
  return null;
}

function stepShopMenu(sim, input) {
  const acts = sim.activities;
  const counter = acts.counters[acts.shop];
  if (counterInReach(sim) !== counter || input.tapped('interact') || sim.state.wanted.stars > 0) {
    acts.shop = null;
    return;
  }
  for (let s = 1; s <= 4; s++) if (input.tapped(`slot${s}`)) counter.buy(sim.state, s - 1);
}

export function stepActivities(sim, input, dt) {
  const { state } = sim;
  const acts = sim.activities;
  applyTune(sim);
  if (state.phase !== 'play') return;
  if (acts.shop) { stepShopMenu(sim, input); acts.claimsE = true; stepStreetRaces(sim, dt); return; }
  const free = !state.story.retry && !(state.player.dying > 0);
  let claimed = !free;
  const ring = raceAtStart(sim);
  if (ring && !claimed && !state.story.active && input.tapped('interact')) {
    claimed = true;
    if (canStartRace(sim) && !acts.taxi.fare) {
      if (acts.taxi.onDuty) goOffDuty(sim, acts.taxi);
      startRace(sim, ring);
    } else emit(state, 'raceRefused', { name: ring.name, reason: state.wanted.stars ? 'No racing with the DPD watching.' : acts.taxi.fare ? 'Not with a fare in the back.' : 'Stop in the ring first.' });
  }
  const counter = counterInReach(sim);
  if (counter && !claimed && input.tapped('interact')) {
    claimed = true;
    acts.shop = counter.id;
    emit(state, 'shopOpen', { shop: counter.name });
  }
  if (!claimed && stepPrestonPosters(sim, input, claimed)) claimed = true;
  stepHumanTaxi(sim, input, dt, claimed || !!ring);
  stepStreetRaces(sim, dt);
  stepExportList(sim);
  acts.claimsE = !!(counter || posterInReach(sim) || ring);
}

// A job starting, a BOOKED card or a quit to the title: the race and the fare are called off.
export function stopActivities(sim) {
  const acts = sim.activities;
  if (acts.races.race) endRace(sim);
  if (acts.taxi.onDuty) goOffDuty(sim, acts.taxi, 'The fare got out.');
  acts.shop = null;
}

const promptAt = (hint, x, y, z) => ({ key: hint.key, text: hint.text, crime: !!hint.crime, x, y, z });

// What the HUD shows of the side activities this frame.
export function activityView(sim) {
  const { state } = sim;
  const acts = sim.activities;
  const p = state.player;
  const view = { objective: null, marker: null, markerSize: 1, blips: [], panel: null, prompt: null, countdown: null, shop: null };
  if (state.phase === 'title') return view;
  // the fixed places: race starts, DitCab ranks, Rick's, and the posters still up nearby
  if (!acts.races.race) for (const r of STREET_RACES) view.blips.push({ ...startRing(r), kind: 'raceStart', label: r.name });
  for (const r of TAXI_RANKS) view.blips.push({ x: r.x, z: r.z, kind: 'cab' });
  view.blips.push({ ...acts.counters.rick.at, kind: 'gunshop', label: "RICOCHET RICK'S" });
  view.blips.push(...posterBlips(sim));
  if (acts.shop) {
    const c = acts.counters[acts.shop];
    view.shop = { title: c.name, tag: c.tag, rows: c.rows(state), cash: state.money };
  }
  const race = streetRaceView(sim);
  const taxi = humanTaxiView(sim);
  const live = race?.panel ? race : taxi?.panel ? taxi : null;
  if (live) {
    Object.assign(view, { objective: live.objective, marker: live.marker, markerSize: live.markerSize ?? 1, panel: live.panel, countdown: live.countdown ?? null });
    if (live.blip) view.blips.push(live.blip);
    if (live.extraBlips) view.blips.push(...live.extraBlips);
  } else if (race?.objective) view.objective = race.objective;
  else if (taxi?.objective) view.objective = taxi.objective;
  else if (p.mode === 'car' && onExportList(state, p.car) && !state.story.active && state.story.done.length) {
    const drop = acts.exports.drop;
    const done = state.progress.exported.length;
    view.objective = { title: `EXPORT LIST ${done}/${EXPORT_LIST.length}`, text: `Charles wants this ${p.car.spec.name}: stop at his workshop door in Harborside, no stars` };
    view.marker = drop;
    view.blips.push({ ...drop, kind: 'target', label: 'EXPORT DROP' });
  }
  // the floating key prompt: a race start, a fare duty switch, a counter, a poster
  const hint = race?.hint ?? taxi?.hint;
  if (hint?.at) view.prompt = promptAt(hint, hint.at.x, hint.at.y + 2.3, hint.at.z);
  const counter = !acts.shop && counterInReach(sim);
  if (!view.prompt && counter) view.prompt = promptAt({ key: 'E', text: counter.id === 'rick' ? `SHOP · ${counter.name}` : 'WORKSHOP UPGRADES' }, counter.at.x, 1.9, counter.at.z);
  const poster = !view.prompt && posterInReach(sim);
  if (poster) view.prompt = promptAt({ key: 'E', text: 'TEAR DOWN · PRESTON POSTER' }, poster.x, poster.y + 1.05, poster.z);
  if (state.story.retry) view.prompt = null; // E retries the failed job first
  return view;
}

// The counters on the HUD's tally line and the pause menu.
export function activityTally(state, posterCount) {
  const pr = state.progress;
  return {
    fares: pr.fares, bestStreak: pr.bestStreak, earned: pr.faresEarned,
    racesWon: pr.racesWon.length, races: STREET_RACES.length,
    exported: pr.exported.length, exports: EXPORT_LIST.length,
    posters: pr.posters.length, postersOf: posterCount,
  };
}
