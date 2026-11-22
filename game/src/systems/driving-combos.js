// Driving combos: style at the wheel pays. Skimming past a moving car at speed (NEAR MISS, more
// for a DPD cruiser), a stretch on the wrong side of the road (ONCOMING), a held slide (DRIFT xN),
// a hard hit on a cruiser (BIG HIT) or wrecking one (TAKEDOWN) each join a chain. Every second
// trick inside three seconds of the last one raises the multiplier (up to x5); when the chain runs out,
// it banks as cash and STREET REP. Crashing into anything else drops the chain. The best chain
// is kept in the progress record, and the pause menu shows it.
import { emit } from '../core/game-state.js';
import { addRep } from './progression.js';
import { carCircles } from '../vehicles/car-physics.js';
import { nearestNode, roadCoord, ROAD_HALF } from '../world/road-network.js';

export const COMBO_TRICKS = {
  nearMiss: { name: 'NEAR MISS', cash: 50 },
  nearMissCop: { name: 'NEAR MISS · DPD', cash: 100 },
  oncoming: { name: 'ONCOMING', cash: 30 },
  drift: { name: 'DRIFT', cash: 20 },
  bigHit: { name: 'BIG HIT', cash: 120 },
  takedown: { name: 'TAKEDOWN', cash: 300 },
};

export const COMBO = {
  window: 3,          // seconds to land the next trick
  maxMult: 5,
  nearSpeed: 14,      // m/s Andrei must be doing for a near miss
  nearGap: 1.1,       // metres of air between the bodywork
  nearSettle: 0.25,   // seconds without contact before it counts
  nearAgain: 4,       // seconds before the same car counts again
  oncomingSpeed: 14,
  oncomingEvery: 2,   // seconds on the wrong side per ONCOMING
  driftSlip: 3.2,     // m/s of sideways slide
  driftSpeed: 9,
  driftStep: 0.5,     // seconds of slide per DRIFT count
  bigHit: 7,          // impact (m/s) on a cruiser for a BIG HIT
  dropImpact: 7,      // impact on anything else that drops the chain
  repShare: 0.1,      // REP per banked dollar
  bankedShow: 2.5,
};

export function createCombo() {
  return { links: [], tricks: 0, cash: 0, timer: 0, drift: 0, driftCount: 0, oncoming: 0, pending: new Map(), seen: new Map(), banked: null, lost: null };
}

// x1 for one trick, x2 from two, x3 from four, x4 from six, x5 from eight
const multiplier = (combo) => Math.min(COMBO.maxMult, 1 + Math.floor(combo.tricks / 2));

// Adds one trick to the chain: the same trick again counts up (NEAR MISS x2).
export function addTrick(state, id, cash = COMBO_TRICKS[id].cash) {
  const combo = (state.combo ??= createCombo());
  const last = combo.links[combo.links.length - 1];
  if (last && last.id === id) { last.count++; last.cash += cash; } else combo.links.push({ id, name: COMBO_TRICKS[id].name, count: 1, cash });
  combo.tricks++;
  combo.cash += cash;
  combo.timer = COMBO.window;
  combo.lastAt = state.time;
  emit(state, 'comboTrick', { id, name: COMBO_TRICKS[id].name, cash, mult: multiplier(combo) });
}

function bank(state) {
  const combo = state.combo;
  if (!combo.links.length) return;
  const mult = multiplier(combo);
  const cash = combo.cash * mult;
  state.money += cash;
  const rep = Math.round(cash * COMBO.repShare);
  if (rep > 0) addRep(state, rep, 'combo');
  const pr = state.progress;
  if (cash > (pr.bestCombo ?? 0)) { pr.bestCombo = cash; pr.bestComboMult = mult; }
  combo.banked = { cash, mult, rep, at: state.time };
  emit(state, 'comboBanked', { cash, mult, rep, tricks: combo.tricks });
  resetChain(combo);
}

function drop(state, why) {
  const combo = state.combo;
  if (combo.links.length) {
    combo.lost = { cash: combo.cash * multiplier(combo), why, at: state.time };
    emit(state, 'comboLost', { why });
  }
  resetChain(combo);
}

function resetChain(combo) {
  combo.links = [];
  combo.tricks = 0;
  combo.cash = 0;
  combo.timer = 0;
  combo.drift = 0;
  combo.driftCount = 0;
  combo.oncoming = 0;
}

// The gap of air between two cars' bodywork (negative when they touch).
const circA = new Float64Array(6);
const circB = new Float64Array(6);
function gapBetween(a, b) {
  const ra = carCircles(a, circA);
  const rb = carCircles(b, circB);
  let best = Infinity;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) best = Math.min(best, Math.hypot(circA[i * 2] - circB[j * 2], circA[i * 2 + 1] - circB[j * 2 + 1]) - ra - rb);
  return best;
}

// On a street (not in a crossing), driving along it on the left of the centre line.
function wrongSide(car, speed) {
  const { k, m } = nearestNode(car.x, car.z);
  const dx = car.x - roadCoord(k);
  const dz = car.z - roadCoord(m);
  if (Math.abs(dx) < ROAD_HALF && Math.abs(dz) > ROAD_HALF + 3 && Math.abs(car.vz) > speed * 0.8) return dx * Math.sign(car.vz) > 0.5; // north-south street
  if (Math.abs(dz) < ROAD_HALF && Math.abs(dx) > ROAD_HALF + 3 && Math.abs(car.vx) > speed * 0.8) return dz * Math.sign(car.vx) < -0.5; // east-west street
  return false;
}

function watchNearMisses(state, fleet, car, speed) {
  const combo = state.combo;
  if (combo.seen.size > 120) for (const [id, t] of combo.seen) if (state.time - t > COMBO.nearAgain) combo.seen.delete(id);
  for (const other of fleet.cars) {
    if (other === car || other.asleep || Math.abs(other.x - car.x) > 9 || Math.abs(other.z - car.z) > 9) continue;
    if (Math.hypot(other.vx, other.vz) < 2 && !other.driver) continue; // parked at the kerb: no credit
    const gap = gapBetween(car, other);
    if (gap <= 0 || gap > COMBO.nearGap) continue;
    if (state.time - (combo.seen.get(other.id) ?? -99) < COMBO.nearAgain || combo.pending.has(other.id)) continue;
    const closing = Math.hypot(car.vx - other.vx, car.vz - other.vz);
    if (closing > 8) combo.pending.set(other.id, { at: state.time, cop: other.driver === 'police' });
  }
  for (const [id, n] of combo.pending) {
    if (state.time - n.at < COMBO.nearSettle) continue;
    combo.pending.delete(id);
    combo.seen.set(id, state.time);
    addTrick(state, n.cop ? 'nearMissCop' : 'nearMiss');
  }
}

// One step, after the cars have moved and crashed.
export function stepDrivingCombos(sim, dt) {
  const { state, fleet } = sim;
  const combo = (state.combo ??= createCombo());
  const p = state.player;
  const car = p.mode === 'car' ? p.car : null;
  for (const e of state.events) {
    if (e.type === 'busted' || e.type === 'flatlined') { drop(state, 'BOOKED'); return; }
    if (e.type !== 'crash' || !car || (e.car !== car && e.other !== car)) continue;
    const other = e.car === car ? e.other : e.car;
    if (other) { combo.pending.delete(other.id); combo.seen.set(other.id, state.time); }
    // a BIG HIT is Andrei driving into a cruiser in front of him, not a cruiser ramming his tail
    const ahead = other && (other.x - car.x) * Math.sin(car.heading) + (other.z - car.z) * Math.cos(car.heading) > 1;
    if (other?.driver === 'police' && ahead && e.impact >= COMBO.bigHit && Math.hypot(car.vx, car.vz) > 10) {
      addTrick(state, 'bigHit');
      if (other.health <= 0 && !other.takenDown) { other.takenDown = true; addTrick(state, 'takedown'); }
    } else if (e.impact >= COMBO.dropImpact && other?.driver !== 'police') drop(state, 'CRASHED');
  }
  if (!car || car.health <= 0) { bank(state); return; } // out of the car (or a wreck): what is there banks
  const speed = Math.hypot(car.vx, car.vz);
  if (speed > COMBO.nearSpeed && !car.spec.boat) watchNearMisses(state, fleet, car, speed);
  // a held slide counts up every half second; the chain stays open while it lasts (a spin-out
  // from a DPD PIT is not style)
  if (!(car.spin > 0) && Math.abs(car.lateral) > COMBO.driftSlip && Math.abs(car.forward) > COMBO.driftSpeed) {
    combo.drift += dt;
    if (combo.drift >= COMBO.driftStep) { combo.drift -= COMBO.driftStep; combo.driftCount++; addTrick(state, 'drift'); }
  } else combo.drift = Math.max(0, combo.drift - dt);
  if (!car.spec.boat && speed > COMBO.oncomingSpeed && wrongSide(car, speed)) {
    combo.oncoming += dt;
    if (combo.oncoming >= COMBO.oncomingEvery) { combo.oncoming = 0; addTrick(state, 'oncoming'); }
  } else combo.oncoming = 0;
  if (combo.links.length) {
    combo.timer -= dt;
    if (combo.timer <= 0) bank(state);
  }
}

// What the combo pop-up shows: the chain's lines, the multiplier, the running total and how much
// of the window is left; after a chain ends, BANKED or LOST for a moment.
export function comboView(state) {
  const combo = state.combo;
  if (!combo) return null;
  if (combo.links.length) {
    return {
      live: true,
      lines: combo.links.slice(-3).map((l) => `${l.name}${l.count > 1 ? ` x${l.count}` : ''} +$${l.cash}`),
      mult: multiplier(combo),
      total: combo.cash * multiplier(combo),
      left: Math.max(0, combo.timer / COMBO.window),
    };
  }
  const b = combo.banked;
  if (b && state.time - b.at < COMBO.bankedShow) return { live: false, lines: [`COMBO BANKED x${b.mult}`], total: b.cash, rep: b.rep, left: 0 };
  const l = combo.lost;
  if (l && state.time - l.at < COMBO.bankedShow) return { live: false, lost: true, lines: [`COMBO LOST · ${l.why}`], total: l.cash, left: 0 };
  return null;
}
