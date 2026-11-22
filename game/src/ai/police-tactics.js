// DPD pursuit tactics. With Andrei at the wheel, every cruiser that has eyes on him gets a job, and
// the response list on the HUD names it:
// - from three stars the lead cruiser RAMS him;
// - from four stars the next two BOX him IN, one riding alongside on each side;
// - at five stars, when the lead is behind him at a chase speed, it lines up a PIT MANOEUVRE
//   instead: it draws level with his rear quarter, turns in, and his car spins out; and every
//   roadblock lays a SPIKE STRIP across the road in front of it: the tyres that roll over it burst
//   (vehicles/tyres.js).
import { emit } from '../core/game-state.js';
import { burstTyre, wheelPoints } from '../vehicles/tyres.js';
import { nearestNode, roadCoord } from '../world/road-network.js';

export const DPD_TACTICS = [
  { id: 'ram', name: 'RAMMING', from: 3, colour: 'red', what: 'the lead cruiser drives into him' },
  { id: 'box', name: 'BOXING IN', from: 4, colour: 'yellow', what: 'two cruisers ride alongside, one on each side' },
  { id: 'pit', name: 'PIT MANOEUVRE', from: 5, colour: 'red', what: 'the lead cruiser clips his rear quarter and spins him out' },
  { id: 'spikes', name: 'SPIKE STRIP', from: 5, colour: 'yellow', what: 'a stinger across the road in front of each roadblock' },
];

export const TACTICS = {
  ramFrom: 3,          // stars: the lead cruiser rams
  boxFrom: 4,          // stars: two more box him in
  pitFrom: 5,          // stars: PIT manoeuvres, and spike strips at the roadblocks
  pitSpeed: [11, 44],  // m/s: a PIT only at chase speeds
  pitCooldown: 25,     // seconds after a PIT before the DPD tries another
  pitBehind: 2.2,      // metres behind Andrei's centre the cruiser's nose aims (his rear quarter)
  pitSide: 2.7,        // metres to his side while lining it up
  pitSpin: 1.1,        // rad/s of yaw the clip puts on his car: about 30 degrees, a wobble he can catch
  pitSlip: 0.6,        // seconds the tyres let go
  pitTry: 4,           // seconds a cruiser tries to land one before it gives up for a while
  pitClear: 22,        // metres from the nearest crossing: a PIT only on a straight
  boxSide: 3.5,        // metres to his side for a cruiser boxing him in
  boxRange: 45,
  stripAhead: 14,      // metres in front of the roadblock's cars
  stripHalf: 6.6,      // half the road: kerb to kerb
  stripDepth: 0.6,     // half the depth a wheel counts as on it (a fast wheel moves 0.7 m a step)
};

// The radio name of a cruiser, the same every time it is mentioned.
export const callsign = (car) => `CRUISER 4-${(car.id * 7) % 89 + 10}`;

// Andrei's car frame: forward, right of the nose, and where (x, z) lies in it.
function frameOf(car) {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  return { fx, fz, rx: -fz, rz: fx };
}
function relative(f, from, x, z) {
  const dx = x - from.x;
  const dz = z - from.z;
  return { along: dx * f.fx + dz * f.fz, side: dx * f.rx + dz * f.rz };
}

// On a straight stretch of street, well clear of the crossings.
function onStraight(car) {
  const { k, m } = nearestNode(car.x, car.z);
  return Math.hypot(car.x - roadCoord(k), car.z - roadCoord(m)) > TACTICS.pitClear;
}

// Jobs for this step: the lead (police.lead) rams or PITs, the next two box him in.
export function assignTactics(police, state) {
  const p = state.player;
  for (const u of police.units) if (u.ai) u.ai.tactic = null;
  if (state.wanted.stars < TACTICS.ramFrom || p.mode !== 'car' || p.car.spec.boat) return;
  const stars = state.wanted.stars;
  const car = p.car;
  const f = frameOf(car);
  const speed = Math.hypot(car.vx, car.vz);
  const lead = police.lead;
  if (lead) {
    const rel = relative(f, car, lead.x, lead.z);
    const pitReady = stars >= TACTICS.pitFrom && state.time > (police.pitReadyAt ?? 0) && speed > TACTICS.pitSpeed[0] && speed < TACTICS.pitSpeed[1] && onStraight(car);
    // a PIT starts from behind or level; once lined up, the cruiser keeps its side, and if it has
    // not landed it within a few seconds it drops back to ramming for a while
    let pit = pitReady && rel.along < 3;
    if (pit) {
      lead.ai.pitSince ??= state.time;
      if (state.time - lead.ai.pitSince > TACTICS.pitTry) { pit = false; police.pitReadyAt = state.time + TACTICS.pitCooldown / 2; }
    }
    lead.ai.tactic = pit ? 'pit' : 'ram';
    if (pit && !lead.ai.pitSide) lead.ai.pitSide = rel.side >= 0 ? 1 : -1;
    if (!pit) { lead.ai.pitSide = 0; lead.ai.pitSince = null; }
  }
  if (stars < TACTICS.boxFrom) return;
  const boxers = police.units
    .filter((u) => u !== lead && u.ai?.mode === 'pursuit' && u.ai.los && !u.ai.deployed && u.ai.dist < TACTICS.boxRange)
    .sort((a, b) => a.ai.dist - b.ai.dist)
    .slice(0, 2);
  // the nearer one keeps the side it is on, the other takes the far side
  let first = 0;
  boxers.forEach((u, i) => {
    const side = relative(f, car, u.x, u.z).side >= 0 ? 1 : -1;
    u.ai.tactic = 'box';
    u.ai.boxSide = i === 0 ? side : -first;
    if (i === 0) first = side;
  });
}

// Where a cruiser with a tactic steers and how fast it wants to go, or null to chase as usual.
export function tacticAim(car, state) {
  const ai = car.ai;
  if (ai.tactic !== 'pit' && ai.tactic !== 'box') return null;
  const target = state.player.car;
  const f = frameOf(target);
  const speed = Math.hypot(target.vx, target.vz);
  const rel = relative(f, target, car.x, car.z);
  if (ai.tactic === 'box') {
    const s = ai.boxSide * TACTICS.boxSide;
    ai.alongside = Math.abs(rel.along) < 5 && Math.abs(rel.side - s) < 2.5;
    return {
      x: target.x + f.fx * 9 + f.rx * s,
      z: target.z + f.fz * 9 + f.rz * s,
      speed: speed + Math.max(-5, Math.min(6, -rel.along * 0.8)),
      capped: true, // boxing in never beats the pursuit's speed cap
    };
  }
  const side = ai.pitSide || 1;
  const err = rel.along + TACTICS.pitBehind;
  // it turns in only on a straight: never in a crossing, where he might be turning himself
  const lined = Math.abs(err) < 1.6 && Math.abs(rel.side) < TACTICS.pitSide + 1.3 && onStraight(target);
  ai.pitStage = lined ? 'turn-in' : 'lining-up';
  if (lined) {
    // turn in: the nose goes for his rear corner
    return { x: target.x - f.fx * TACTICS.pitBehind + f.rx * side * 0.3, z: target.z - f.fz * TACTICS.pitBehind + f.rz * side * 0.3, speed: speed + 2.5 };
  }
  // draw level beside his rear quarter, running parallel
  return {
    x: target.x + f.fx * (8 - TACTICS.pitBehind) + f.rx * side * TACTICS.pitSide,
    z: target.z + f.fz * (8 - TACTICS.pitBehind) + f.rz * side * TACTICS.pitSide,
    speed: speed + Math.max(-5, Math.min(8, -err * 1.1)),
  };
}

// A crash between Andrei's car and a cruiser on a PIT: the clip lands, his car spins out.
export function landPit(police, state, cruiser, car) {
  if (cruiser.ai?.tactic !== 'pit' || car.spec.boat || car.spec.bike) return false;
  const side = cruiser.ai.pitSide || 1;
  car.yawRate -= side * TACTICS.pitSpin; // pushed from the right, the tail goes left, the nose right
  car.spin = TACTICS.pitSlip;
  police.pitReadyAt = state.time + TACTICS.pitCooldown;
  police.pitsLanded = (police.pitsLanded ?? 0) + 1;
  cruiser.ai.pitSide = 0;
  emit(state, 'pitManoeuvre', { by: callsign(cruiser), x: car.x, z: car.z });
  return true;
}

// The stinger a roadblock lays across the road in front of its cars, at five stars.
export function layStrip(block, stars) {
  if (stars < TACTICS.pitFrom) return null;
  return {
    x: block.x - block.sx * TACTICS.stripAhead,
    z: block.z - block.sz * TACTICS.stripAhead,
    acrossX: block.sx === 0, // the strip runs across the road: along x when the road runs along z
    hits: 0,
  };
}

function onStrip(strip, x, z) {
  const along = strip.acrossX ? x - strip.x : z - strip.z;
  const across = strip.acrossX ? z - strip.z : x - strip.x;
  return Math.abs(across) < TACTICS.stripDepth && Math.abs(along) < TACTICS.stripHalf;
}

// Tyres of Andrei's car rolling over a roadblock's strip burst, one by one as they cross it.
export function stepSpikeStrips(sim) {
  const p = sim.state.player;
  if (p.mode !== 'car' || p.car.spec.boat) return;
  const car = p.car;
  for (const block of sim.roadblocks.list) {
    const strip = block.strip;
    if (!strip || Math.abs(car.x - strip.x) > 12 || Math.abs(car.z - strip.z) > 12) continue;
    let burst = 0;
    wheelPoints(car).forEach(([x, z], i) => { if (onStrip(strip, x, z) && burstTyre(car, i)) burst++; });
    if (burst) {
      strip.hits += burst;
      emit(sim.state, 'tyresBurst', { count: burst, left: 4 - car.flats, x: car.x, z: car.z, car });
    }
  }
}
