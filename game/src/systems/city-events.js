// City events: Ditbury does not wait for Andrei. Every few minutes of free roam (no job running, no
// stars), something happens a block or two away, and shows on the radar, the city map and the feed:
// - GLIDE PILE-UP: three Glide robotaxis locked nose to nose in a crossing, every roof saying
//   RECALCULATING, smoke from the bonnets, a crowd filming it;
// - $DITCOIN CRASH: a crowd under a $DITCOIN billboard, watching the coin fall;
// - STREET RACERS, after dark: two tuned Vortex GTs tearing round the blocks, lights or no lights.
// An event ends a couple of minutes later, or once Andrei has been and gone; whatever it put in
// the street goes with it (except a car he is driving).
import { emit } from '../core/game-state.js';
import { BLOCKS, nodePos, exitsFrom, laneRun } from '../world/road-network.js';
import { attachDriver } from '../ai/traffic.js';

export const CITY_EVENTS = {
  pileup: { name: 'GLIDE PILE-UP', line: 'Three robotaxis met in a crossing. None of them will give way.' },
  ditcoin: { name: '$DITCOIN CRASH', line: '$DITCOIN is down 94%. Its holders gather under the billboard to watch.' },
  racers: { name: 'STREET RACERS', line: 'Two tuned Vortex GTs are tearing round the blocks. Catch them if you can.' },
};

export const EVENTS = { first: 75, every: [150, 240], lasts: 120, near: [110, 260], seen: 40, gone: 200 };

export function createCityEvents(rng) {
  return { rng, timer: EVENTS.first, active: null, count: 0 };
}

// A crossing a block or two from Andrei, inside the ring road.
function crossingNear(ev, p) {
  const options = [];
  for (let k = 1; k < BLOCKS; k++) {
    for (let m = 1; m < BLOCKS; m++) {
      const n = nodePos(k, m);
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d > EVENTS.near[0] && d < EVENTS.near[1]) options.push({ k, m, ...n });
    }
  }
  return options.length ? ev.rng.pick(options) : null;
}

// People standing at `spots`, all looking at (x, z), staying put.
function gather(sim, x, z, spots) {
  const people = [];
  for (const [px, pz] of spots) {
    const ped = sim.addPerson(px, pz, Math.atan2(x - px, z - pz), 'idle');
    ped.timer = 1e9; // they are not going anywhere until it is over,
    ped.mission = true; // and the crowd does not recycle them meanwhile
    people.push(ped);
  }
  return people;
}

// Up on one corner of the crossing, half on the pavement: the lanes stay open, just.
function startPileup(sim, c) {
  const sx = sim.cityEvents.rng.pick([-1, 1]);
  const sz = sim.cityEvents.rng.pick([-1, 1]);
  const x = c.x + sx * 10;
  const z = c.z + sz * 10;
  const cars = [[-2.4, -1.6, 0.7], [2.4, 0.6, 2.3], [-0.3, 2.6, -2.1]].map(([dx, dz, h]) => {
    const car = sim.fleet.spawn('robotaxi', x + dx * sx, z + dz * sz, h);
    Object.assign(car, { persistent: true, health: 32, glide: { glitch: 1e9 } }); // RECALCULATING, forever
    return car;
  });
  // the onlookers on the two pavements that meet at that corner, phones out
  const spots = [14, 17, 20].flatMap((d) => [[c.x + sx * d, c.z + sz * 9], [c.x + sx * 9, c.z + sz * d]]);
  return { x, z, cars, people: gather(sim, x, z, spots) };
}

function startDitcoin(sim, p) {
  // the boards on the beach boulevard's sand: the crowd stands on the boardwalk, off the road
  const boards = sim.world.city.billboards.filter((b) => b.ad === 'ditcoin' && b.z > 490)
    .map((b) => ({ b, d: Math.hypot(b.x - p.x, b.z - p.z) }))
    .filter((o) => o.d > EVENTS.near[0] * 0.6 && o.d < EVENTS.near[1] * 1.4);
  if (!boards.length) return null;
  const { b } = sim.cityEvents.rng.pick(boards);
  // the crowd stands on the ground in front of the board, looking up at it
  const x = b.x + Math.sin(b.face) * 7;
  const z = b.z + Math.cos(b.face) * 7;
  const spots = [];
  for (let i = 0; i < 9; i++) spots.push([x + (i % 5) * 1.6 - 3.2, z + Math.floor(i / 5) * 1.5 + sim.cityEvents.rng.range(-0.4, 0.4)]);
  return { x: b.x, z: b.z, cars: [], people: gather(sim, b.x, b.z, spots) };
}

function startRacers(sim, c) {
  const dir = sim.cityEvents.rng.pick(exitsFrom(c.k, c.m));
  const run = laneRun(c.k, c.m, dir, 1);
  const cars = [0.15, 0.35].map((t) => {
    const x = run.from.x + (run.to.x - run.from.x) * t;
    const z = run.from.z + (run.to.z - run.from.z) * t;
    const heading = Math.atan2(dir.x, dir.z);
    const car = sim.fleet.spawn('sports', x, z, heading, sim.cityEvents.rng.pick(['#ff3b30', '#ffcc00', '#2bd96b', '#7b5cff']));
    attachDriver(car, { x, z, heading, dir, lane: 1, run }, sim.traffic.rng);
    Object.assign(car.ai, { cruise: 30, keep: true, race: { turn: 13 } });
    car.vx = Math.sin(heading) * 18;
    car.vz = Math.cos(heading) * 18;
    car.persistent = true;
    sim.traffic.drivers.push(car);
    return car;
  });
  return { x: c.x, z: c.z, cars, people: [], moving: true };
}

// Starts event `id` (or the next one due) near Andrei; null if there is no room for it.
export function startCityEvent(sim, id) {
  const { state } = sim;
  const p = state.player;
  const ev = sim.cityEvents;
  const night = state.hour > 20 || state.hour < 5;
  const kind = id ?? ev.rng.pick(night ? ['racers', 'pileup', 'ditcoin'] : ['pileup', 'ditcoin']);
  const c = crossingNear(ev, p);
  if (!c) return null;
  const made = kind === 'pileup' ? startPileup(sim, c) : kind === 'ditcoin' ? startDitcoin(sim, p) : startRacers(sim, c);
  if (!made) return null;
  ev.active = { id: kind, ...CITY_EVENTS[kind], ...made, until: state.time + EVENTS.lasts, visited: false };
  ev.count++;
  emit(state, 'cityEvent', { name: CITY_EVENTS[kind].name, line: CITY_EVENTS[kind].line });
  return ev.active;
}

// The event is over: its cars and people go (a new game ends it too).
export function endCityEvent(sim) {
  const a = sim.cityEvents.active;
  if (!a) return;
  const p = sim.state.player;
  for (const car of a.cars) {
    if (p.car === car || p.enterCar === car) continue;
    const i = sim.traffic.drivers.indexOf(car);
    if (i >= 0) sim.traffic.drivers.splice(i, 1);
    car.driver = null;
    sim.fleet.remove(car);
  }
  for (const ped of a.people) sim.removePerson(ped);
  sim.cityEvents.active = null;
}

export function stepCityEvents(sim, dt) {
  const { state } = sim;
  const ev = sim.cityEvents;
  const p = state.player;
  const a = ev.active;
  if (a) {
    // a moving event (the racers) is where its lead car is
    if (a.moving && a.cars[0]) { a.x = a.cars[0].x; a.z = a.cars[0].z; }
    const d = Math.hypot(a.x - p.x, a.z - p.z);
    if (d < EVENTS.seen) a.visited = true;
    if (state.time > a.until || (a.visited && d > EVENTS.gone)) endCityEvent(sim);
    return;
  }
  // the city only stages its own drama between jobs, with nobody after Andrei
  if (state.phase !== 'play' || state.story.active || state.wanted.stars > 0) return;
  ev.timer -= dt;
  if (ev.timer > 0) return;
  ev.timer = startCityEvent(sim) ? ev.rng.range(...EVENTS.every) : 10;
}

// The event's blip on the radar and the map.
export const cityEventBlip = (sim) => (sim.cityEvents.active ? { x: sim.cityEvents.active.x, z: sim.cityEvents.active.z, kind: 'event', label: sim.cityEvents.active.name } : null);
