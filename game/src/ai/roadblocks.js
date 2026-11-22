// DPD roadblocks, from four stars: dispatch picks the crossing Andrei is heading for, two or three
// blocks out, and parks two cruisers nose to nose across the road before it, officers out behind
// them with guns drawn, and at five stars a spike strip across the road in front (police-tactics.js). The gap
// at each kerb is too narrow for a car (a motorbike just fits). Ram through, turn off before it,
// or go round. Once he is past, or the heat drops below four
// stars, the units pull out and join the chase.
import { deployOfficers } from './police.js';
import { layStrip } from './police-tactics.js';
import { nearestNode, nodePos, nodeExists } from '../world/road-network.js';

export const ROADBLOCKS = { stars: 4, every: 20, firstAfter: 4, max: 2, setBack: 11, half: 3.2, minDist: 70, pastBy: 45, clearDist: 240 };

export function createRoadblocks(rng) {
  return { rng, list: [], timer: ROADBLOCKS.firstAfter, nextId: 1 };
}

// The crossing two or three blocks ahead along Andrei's travel (or where he faces, on foot).
function crossingAhead(p) {
  const speed = Math.hypot(p.vx, p.vz);
  const fx = speed > 3 ? p.vx / speed : Math.sin(p.heading);
  const fz = speed > 3 ? p.vz / speed : Math.cos(p.heading);
  const alongX = Math.abs(fx) > Math.abs(fz);
  const sx = alongX ? Math.sign(fx) : 0;
  const sz = alongX ? 0 : Math.sign(fz);
  const { k, m } = nearestNode(p.x, p.z);
  for (const n of [2, 3]) {
    if (nodeExists(k + sx * n, m + sz * n)) return { node: nodePos(k + sx * n, m + sz * n), sx, sz };
  }
  return null;
}

// Two cruisers across the approach to `c.node`, angled into a shallow V, officers deployed.
export function placeRoadblock(sim, c) {
  const { police, fleet, state } = sim;
  const R = ROADBLOCKS;
  const cx = c.node.x - c.sx * R.setBack;
  const cz = c.node.z - c.sz * R.setBack;
  if (Math.hypot(cx - state.player.x, cz - state.player.z) < R.minDist) return null;
  if (fleet.nearest(cx, cz, 9, (car) => car.driver === 'player')) return null;
  // traffic already standing there is waved through (taken off the street) to make room
  for (const car of fleet.cars.slice()) {
    if (car.driver === 'ai' && Math.abs(car.x - cx) < 9 && Math.abs(car.z - cz) < 9 && car.ai?.kind === 'traffic') {
      car.driver = null;
      sim.traffic.drivers.splice(sim.traffic.drivers.indexOf(car), 1);
      fleet.remove(car);
    }
  }
  const block = { id: sim.roadblocks.nextId++, x: cx, z: cz, sx: c.sx, sz: c.sz, cars: [], near: false, since: state.time };
  for (const side of [1, -1]) {
    // lateral offset across the road; each car's nose points at the middle
    const lx = c.sz !== 0 ? side * R.half : 0;
    const lz = c.sx !== 0 ? side * R.half : 0;
    const heading = Math.atan2(-lx, -lz) + side * 0.32;
    const car = fleet.spawn('police', cx + lx, cz + lz, heading);
    car.driver = 'police';
    car.siren = true;
    car.ai = { kind: 'police', mode: 'roadblock', block: block.id, route: [], node: null, dir: null, stuck: 0, reverse: 0, deployed: false, offRoute: true, dist: 99, los: false };
    police.units.push(car);
    deployOfficers(police, car);
    block.cars.push(car);
  }
  block.strip = layStrip(block, state.wanted.stars); // at five stars, a stinger across the road in front
  sim.roadblocks.list.push(block);
  return block;
}

// One step: set up new blocks ahead of a five- or four-star run, and release old ones.
export function stepRoadblocks(sim, dt) {
  const { state } = sim;
  const rb = sim.roadblocks;
  const p = state.player;
  const R = ROADBLOCKS;
  const hot = state.wanted.stars >= R.stars;
  for (let i = rb.list.length - 1; i >= 0; i--) {
    const b = rb.list[i];
    const d = Math.hypot(p.x - b.x, p.z - b.z);
    if (d < 30) b.near = true;
    const past = b.near && d > R.pastBy;
    if (!hot || past || d > R.clearDist) {
      // the units pull out and join the hunt (or go home, if the heat is off)
      for (const car of b.cars) if (car.ai && car.ai.mode === 'roadblock') { car.ai.mode = 'pursuit'; car.ai.offRoute = true; }
      rb.list.splice(i, 1);
    }
  }
  if (!hot) { rb.timer = R.firstAfter; return; }
  rb.timer -= dt;
  if (rb.timer > 0 || rb.list.length >= R.max) return;
  rb.timer = R.every;
  const c = crossingAhead(p);
  if (!c || !placeRoadblock(sim, c)) rb.timer = 2; // try again shortly
}

export const isRoadblockUnit = (car) => car?.ai?.mode === 'roadblock';

export function dismissRoadblocks(rb) {
  rb.list.length = 0;
  rb.timer = ROADBLOCKS.firstAfter;
}
