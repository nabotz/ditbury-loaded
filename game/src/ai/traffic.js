// Ditbury's traffic: drivers who keep to their lane, stop at red lights and behind the car in
// front, slow for turns, choose a new direction at every crossing, honk at people in the road,
// and floor it when a chase comes through. Cars are recycled around the player so the streets
// stay busy wherever Andrei goes.
import { BLOCKS, exitsFrom, laneRun, turnPath, signalState } from '../world/road-network.js';
import { CAR_CATALOG, TRAFFIC_MIX } from '../vehicles/car-catalog.js';
import { emit } from '../core/game-state.js';

export const TRAFFIC = {
  count: 40, spawnMin: 70, spawnMax: 190, despawn: 290, cruise: 13.5, turnSpeed: 6.5,
  brakeDecel: 5, gap: 2.4, panicCruise: 21,
  passAfter: 2.5, passFor: 6, // seconds behind a stalled car before going round it, and to get by
  giveUp: 25,                 // seconds stuck before the city quietly tows a car away
};

export function createTraffic(rng) {
  return { rng, drivers: [], clock: 0 };
}

const weightedPick = (rng, table) => {
  const total = table.reduce((s, [, w]) => s + w, 0);
  let r = rng.next() * total;
  for (const [item, w] of table) if ((r -= w) <= 0) return item;
  return table[0][0];
};

// Puts a car on a random lane run between spawnMin and spawnMax from `focus`, clear of other cars.
export function placeOnLane(rng, fleet, focus, car, minDist = TRAFFIC.spawnMin, maxDist = TRAFFIC.spawnMax) {
  for (let tries = 0; tries < 24; tries++) {
    const k = rng.int(0, BLOCKS);
    const m = rng.int(0, BLOCKS);
    const dirs = exitsFrom(k, m);
    const dir = rng.pick(dirs);
    const lane = rng.next() < 0.6 ? 1 : 0;
    const run = laneRun(k, m, dir, lane);
    const t = rng.range(0.1, 0.75);
    const x = run.from.x + (run.to.x - run.from.x) * t;
    const z = run.from.z + (run.to.z - run.from.z) * t;
    const d = Math.hypot(x - focus.x, z - focus.z);
    if (d < minDist || d > maxDist) continue;
    if (fleet.nearest(x, z, 14, (c) => c !== car)) continue;
    return { x, z, heading: Math.atan2(dir.x, dir.z), dir, lane, run };
  }
  return null;
}

export function attachDriver(car, spot, rng) {
  car.driver = 'ai';
  car.ai = {
    kind: 'traffic', dir: spot.dir, lane: spot.lane, node: spot.run.next,
    route: [{ x: spot.run.to.x, z: spot.run.to.z, stop: true, k: spot.run.next.k, m: spot.run.next.m, axis: spot.dir.axis }],
    cruise: TRAFFIC.cruise * rng.range(0.85, 1.15), stuck: 0, honk: 0, panic: 0, turning: false,
  };
  car.x = spot.x;
  car.z = spot.z;
  car.heading = spot.heading;
  const v = car.ai.cruise * 0.7;
  car.vx = Math.sin(spot.heading) * v;
  car.vz = Math.cos(spot.heading) * v;
  car.yawRate = 0;
  car.health = 100;
}

export function spawnTrafficCar(traffic, fleet, focus, minDist, type = weightedPick(traffic.rng, TRAFFIC_MIX)) {
  const rng = traffic.rng;
  const spot = placeOnLane(rng, fleet, focus, null, minDist);
  if (!spot) return null;
  const car = fleet.spawn(type, spot.x, spot.z, spot.heading, rng.pick(CAR_CATALOG[type].paints));
  attachDriver(car, spot, rng);
  traffic.drivers.push(car);
  return car;
}

// At the end of a lane run: pick straight, left or right (never a U-turn) and queue the path. A
// driver with a turn rule (the Ghost's laps) takes the turn the rule says instead.
function planNextManeuver(car, rng) {
  const ai = car.ai;
  const { k, m } = ai.node;
  const options = exitsFrom(k, m).filter((d) => !(d.x === -ai.dir.x && d.z === -ai.dir.z));
  const weights = options.map((d) => (d === ai.dir ? 5 : d.x === -ai.dir.z && d.z === ai.dir.x ? 2.4 : 2));
  let r = rng.next() * weights.reduce((a, b) => a + b, 0);
  let out = options[0];
  for (let i = 0; i < options.length; i++) if ((r -= weights[i]) <= 0) { out = options[i]; break; }
  if (ai.chooseExit) out = ai.chooseExit(k, m, ai.dir);
  for (const p of turnPath(k, m, ai.dir, out, ai.lane)) ai.route.push({ x: p.x, z: p.z, turn: out !== ai.dir });
  const run = laneRun(k, m, out, ai.lane);
  ai.route.push({ x: run.to.x, z: run.to.z, stop: true, k: run.next.k, m: run.next.m, axis: out.axis });
  ai.dir = out;
  ai.node = run.next;
}

// Pure pursuit: aim at the point `look` metres ahead along the remaining route.
export function pursuitPoint(car, route, look) {
  let px = car.x;
  let pz = car.z;
  let left = look;
  for (const wp of route) {
    const seg = Math.hypot(wp.x - px, wp.z - pz);
    if (seg >= left) return { x: px + ((wp.x - px) * left) / seg, z: pz + ((wp.z - pz) * left) / seg };
    left -= seg;
    px = wp.x;
    pz = wp.z;
  }
  return { x: px, z: pz };
}

export function steerTowards(car, tx, tz, look) {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const dx = tx - car.x;
  const dz = tz - car.z;
  const lx = dx * -fz + dz * fx; // positive: target to the right
  const lz = dx * fx + dz * fz;
  const alpha = Math.atan2(lx, lz);
  const delta = Math.atan((2 * car.spec.wheelbase * Math.sin(alpha)) / Math.max(4, look));
  const maxSteer = car.spec.steer / (1 + Math.abs(car.forward) / 20);
  return Math.max(-1, Math.min(1, delta / maxSteer));
}

export function speedControl(car, target) {
  const c = car.controls;
  const err = target - car.forward;
  if (target < 0.3 && car.forward < 0.6) { c.throttle = 0; c.brake = 0; c.handbrake = true; return; }
  c.handbrake = false;
  if (err > 0) { c.throttle = Math.min(1, Math.max(0.2, err * 0.35)); c.brake = 0; } else { c.throttle = 0; c.brake = Math.min(1, -err * 0.35); }
}

// Distance to the nearest thing in this car's lane ahead (cars, Andrei, pedestrians), the car it
// is (if a car), and whether a person is in the way. `ignore` is a car being overtaken.
const ahead = { gap: Infinity, person: false, car: null };
function clearAhead(car, fleet, state, peds, ignore) {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  ahead.gap = Infinity;
  ahead.person = false;
  ahead.car = null;
  const test = (x, z, halfLen, halfWidth) => {
    const dx = x - car.x;
    const dz = z - car.z;
    const along = dx * fx + dz * fz;
    if (along <= 0 || along > 34) return false;
    const side = Math.abs(dx * -fz + dz * fx);
    if (side > halfWidth + 1.05) return false;
    const g = along - car.spec.length / 2 - halfLen;
    if (g < ahead.gap) { ahead.gap = g; return true; }
    return false;
  };
  for (const other of fleet.cars) {
    if (other === car || other === ignore || Math.abs(other.x - car.x) > 36 || Math.abs(other.z - car.z) > 36) continue;
    if (test(other.x, other.z, other.spec.length / 2, other.spec.width / 2)) ahead.car = other;
  }
  const p = state.player;
  if (p.mode === 'foot' && test(p.x, p.z, 0.3, 0.3)) { ahead.person = true; ahead.car = null; }
  for (const ped of peds) {
    if (Math.abs(ped.x - car.x) > 30 || Math.abs(ped.z - car.z) > 30 || ped.mode === 'gone') continue;
    if (test(ped.x, ped.z, 0.3, 0.3)) { ahead.person = true; ahead.car = null; }
  }
  return ahead;
}

// A car nobody is going to move: parked, abandoned, or wrecked.
const stalled = (other) => !other.driver || other.health <= 0;

function driveTraffic(car, state, fleet, peds, rng, dt) {
  const ai = car.ai;
  // drop waypoints already reached; a stop line only once the car is over it
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  while (ai.route.length) {
    const w = ai.route[0];
    if (w.last) break; // a destination stays on the route until the ride is over
    const d = Math.hypot(w.x - car.x, w.z - car.z);
    const behind = (w.x - car.x) * fx + (w.z - car.z) * fz < 0;
    if (w.stop ? d < 1 || (behind && d < 6) : d < 3.2 || (behind && d < 8)) ai.route.shift();
    else break;
  }
  // a street racer (activities/street-races.js) plans its own route, runs every light, brakes
  // later for corners and carries more speed through them
  const racing = !!ai.race;
  if (ai.route.length < 3 && !ai.goal && !racing) planNextManeuver(car, rng);
  const stopIdx = ai.route.findIndex((w) => w.stop);
  const stop = ai.route[stopIdx];
  const distStop = stop ? Math.hypot(stop.x - car.x, stop.z - car.z) : Infinity;
  const panicking = ai.panic > 0 || racing;
  let target = racing ? ai.cruise : panicking ? TRAFFIC.panicCruise : ai.cruise;
  const turnSpeed = racing ? ai.race.turn : TRAFFIC.turnSpeed;
  const turnNext = ai.route[stopIdx + 1]?.turn;
  if (turnNext && distStop < (racing ? 70 : 34)) target = Math.min(target, turnSpeed + distStop * (racing ? 0.3 : 0.25));
  if (ai.route[0]?.turn) target = Math.min(target, turnSpeed + 1);
  let waitingAtLine = false;
  const room = distStop - car.spec.length / 2 - 0.4;
  const holdAtLine = () => {
    target = Math.min(target, Math.sqrt(2 * TRAFFIC.brakeDecel * Math.max(0, room)));
    waitingAtLine = true;
  };
  if (stop && stopIdx === 0 && !panicking) {
    const light = signalState(stop.k, stop.m, stop.axis, state.time);
    if (light === 'red' || (light === 'amber' && room > 9)) holdAtLine();
  }
  // a driver with a destination (a robotaxi fare) eases to a stop beside it
  const end = ai.goal ? ai.route[ai.route.length - 1] : null;
  if (end) {
    const left = Math.hypot(end.x - car.x, end.z - car.z);
    target = Math.min(target, 1.5 + left * 0.3);
    ai.arrived = ai.route.length === 1 && left < 4;
    if (ai.arrived) target = 0;
  }
  if (ai.hold > 0) { ai.hold -= dt; target = 0; } // told to wait (the Ghost, polite to pedestrians)
  const block = clearAhead(car, fleet, state, peds, ai.passing?.car);
  if (racing && block.car && !ai.passing && block.gap < 28 && block.car.forward < car.forward - 2) ai.passing = { car: block.car, left: 2.5 };
  if (racing && block.car && ai.passing) block.gap = Infinity; // going round it, not braking for it
  if (block.gap < Infinity) target = Math.min(target, Math.max(0, (block.gap - TRAFFIC.gap) * 0.9) + (racing && block.car ? Math.max(0, block.car.forward) : 0));
  // don't block the box: with a queue standing just past the crossing, wait at the line
  if (stop && stopIdx === 0 && block.car && block.gap > room - 0.5 && block.gap < room + 24 && Math.hypot(block.car.vx, block.car.vz) < 2) holdAtLine();
  if (block.person && block.gap < 10) {
    ai.honk -= dt;
    if (ai.honk <= 0) { ai.honk = 2.5; emit(state, 'honk', { car, x: car.x, z: car.z }); }
  }
  // stuck behind a car nobody will move: after a moment, pull round it in the other lane
  const behindStalled = block.car && stalled(block.car) && block.gap < 10 && Math.abs(car.forward) < 1;
  ai.blocked = behindStalled ? (ai.blocked ?? 0) + dt : 0;
  if (ai.blocked > TRAFFIC.passAfter && !ai.passing) ai.passing = { car: block.car, left: TRAFFIC.passFor };
  if (ai.passing) {
    ai.passing.left -= dt;
    const p = ai.passing.car;
    const passed = (p.x - car.x) * fx + (p.z - car.z) * fz < -(car.spec.length + 1);
    if (passed || ai.passing.left <= 0) ai.passing = null;
  }
  const look = 5 + Math.abs(car.forward) * 0.45;
  const aim = pursuitPoint(car, ai.route, look);
  // passing: aim one lane over, towards the centre from the outer lane, out from the inner one
  const shift = ai.passing ? (ai.lane === 1 ? -3.5 : 3.5) : 0;
  car.controls.steer = steerTowards(car, aim.x - fz * shift, aim.z + fx * shift, look);
  if (ai.passing && !racing) target = Math.min(target, TRAFFIC.turnSpeed);
  speedControl(car, target);
  // stuck: not moving while wanting to, or waiting for anything but a light for too long
  const waiting = Math.abs(car.forward) < 0.5 && (target > 2 || !waitingAtLine);
  ai.stuck = waiting ? ai.stuck + dt : 0;
  ai.panic = Math.max(0, ai.panic - dt);
}

// Traffic for one step: drive every AI car, recycle the ones left far behind, top the city up.
export function stepTraffic(traffic, state, world, fleet, peds, dt) {
  const focus = state.player;
  for (let i = traffic.drivers.length - 1; i >= 0; i--) {
    const car = traffic.drivers[i];
    if (car.driver !== 'ai' || car.ai?.kind !== 'traffic') { traffic.drivers.splice(i, 1); continue; }
    driveTraffic(car, state, fleet, peds, traffic.rng, dt);
  }
  traffic.clock += dt;
  if (traffic.clock < 0.5) return;
  traffic.clock = 0;
  for (const car of traffic.drivers) {
    if (car.ai.keep) continue; // a mission's driver stays where the mission put it
    const far = Math.hypot(car.x - focus.x, car.z - focus.z) > TRAFFIC.despawn;
    if (far || car.ai.stuck > TRAFFIC.giveUp || car.health <= 0) {
      const spot = placeOnLane(traffic.rng, fleet, focus, car);
      if (spot) attachDriver(car, spot, traffic.rng);
    }
  }
  // cars Andrei stole and left behind are towed away once he is far from them
  for (const car of [...fleet.cars]) {
    if (!car.driver && !car.persistent && Math.hypot(car.x - focus.x, car.z - focus.z) > 380) fleet.remove(car);
  }
  if (traffic.drivers.length < TRAFFIC.count) spawnTrafficCar(traffic, fleet, focus);
}

// Something loud happened nearby (a crash, a chase, gunfire): drivers within `radius` panic.
export function panicTraffic(traffic, x, z, radius, seconds) {
  for (const car of traffic.drivers) if (Math.hypot(car.x - x, car.z - z) < radius) car.ai.panic = Math.max(car.ai.panic, seconds);
}

