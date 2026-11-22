// STREET RACES: three checkpoint races through Ditbury against three of its worst drivers. Stop in
// a purple start ring in any car with a clean record, press E, pay the entry, and the grid lines
// up; three, two, one, and everyone floors it through the checkpoints (any route you like; the
// rivals take the grid's quickest, ignoring every red light). First across the line takes the
// prize. Wanted stars, a wreck or leaving the car ends the race.
import { midStreet, gridSlot } from '../world/street-spots.js';
import { planRoute } from '../ai/route-planner.js';
import { DIRS } from '../world/road-network.js';
import { emit } from '../core/game-state.js';
import { addRep, hasPerk, REP_FOR } from '../systems/progression.js';
import { say } from '../story/dialogue.js';

export const RACE = { ring: 7, checkpoint: 13, countdown: 3, cruise: 27, turn: 11, timeLimit: 240, stuckFor: 3.5, outOfCar: 6 };

// The courses: a start street and its direction, then checkpoints in the middle of streets.
export const STREET_RACES = [
  {
    id: 'sunpier-sprint', name: 'SUNPIER SPRINT', district: 'Sunpier Beach', entry: 200, prize: 1500,
    start: midStreet(5, 10, 'x'), dir: 'east',
    checkpoints: [midStreet(7, 10, 'x'), midStreet(9, 10, 'x'), midStreet(10, 8, 'z'), midStreet(8, 8, 'x'), midStreet(6, 8, 'x'), midStreet(6, 9, 'z'), midStreet(8, 10, 'x')],
  },
  {
    id: 'harbor-loop', name: 'HARBOR LOOP', district: 'Harborside', entry: 150, prize: 1200,
    start: midStreet(0, 9, 'x'), dir: 'east',
    checkpoints: [midStreet(2, 9, 'x'), midStreet(3, 8, 'z'), midStreet(3, 7, 'z'), midStreet(1, 7, 'x'), midStreet(1, 8, 'z'), midStreet(1, 9, 'z'), midStreet(2, 10, 'x')],
  },
  {
    id: 'heights-climb', name: 'PALM HEIGHTS CLIMB', district: 'Palm Heights', entry: 300, prize: 2200,
    start: midStreet(5, 5, 'x'), dir: 'east',
    checkpoints: [midStreet(7, 5, 'x'), midStreet(8, 3, 'z'), midStreet(8, 1, 'z'), midStreet(9, 1, 'x'), midStreet(10, 0, 'z'), midStreet(8, 0, 'x'), midStreet(6, 0, 'x')],
  },
];

// Ditbury's street racers, each with a ride and a line for the grid.
export const RIVALS = [
  { name: 'LUGNUT LULU', type: 'sports', paint: '#ff5e9a', skill: 1.02, line: 'Nice cab, grandpa. Does it come in fast?' },
  { name: 'VEX', type: 'sports', paint: '#3d5afe', skill: 0.98, line: 'I trained on a Glide simulator. I am basically a robot.' },
  { name: 'DJ TORQUE', type: 'bike', paint: '#ffcc00', skill: 0.95, line: 'This race is sponsored by my mixtape. Out now.' },
];

// Where Andrei stops to enter (the start ring) and the four grid slots behind the start line.
export function startRing(race) {
  const a = gridSlot(race.start, race.dir, 0, 9);
  const b = gridSlot(race.start, race.dir, 1, 9);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
}
const SLOTS = [[0, 0], [1, 0], [0, 9], [1, 9]];
const ANDREI_SLOT = 2;

export function createStreetRaces() {
  return { race: null, offered: null };
}

export const raceFor = (id) => STREET_RACES.find((r) => r.id === id);

// The start ring Andrei's car is stopped in, if any (and whether he may race from it now).
export function raceAtStart(sim) {
  const { state } = sim;
  const p = state.player;
  if (p.mode !== 'car' || p.car.spec.boat || sim.activities.races.race) return null;
  for (const race of STREET_RACES) {
    const ring = startRing(race);
    if (Math.hypot(p.x - ring.x, p.z - ring.z) < RACE.ring) return race;
  }
  return null;
}

export const canStartRace = (sim) => !sim.state.story.active && !sim.state.wanted.stars && Math.abs(sim.state.player.car.forward) < 3;

function placeCar(car, slot) {
  Object.assign(car, { x: slot.x, z: slot.z, heading: slot.heading, vx: 0, vz: 0, yawRate: 0, forward: 0, lateral: 0 });
}

export function startRace(sim, def) {
  const { state, fleet, traffic } = sim;
  const p = state.player;
  if (state.money < def.entry) { emit(state, 'raceRefused', { name: def.name, entry: def.entry }); return; }
  state.money -= def.entry;
  const dir = DIRS.find((d) => d.name === def.dir);
  const slots = SLOTS.map(([lane, back]) => gridSlot(def.start, def.dir, lane, back));
  // clear the grid of traffic first
  for (const car of fleet.cars) {
    if (car === p.car || !car.driver || car.driver === 'player') continue;
    if (slots.some((s) => Math.hypot(car.x - s.x, car.z - s.z) < 7) && car.ai?.kind === 'traffic' && !car.ai.keep) car.ai.stuck = 99;
  }
  placeCar(p.car, slots[ANDREI_SLOT]);
  const racers = RIVALS.map((r, i) => {
    const slot = slots[[0, 1, 3][i]];
    const car = fleet.spawn(r.type, slot.x, slot.z, slot.heading, r.paint);
    car.persistent = true;
    car.driver = 'ai';
    car.armour = 0.4; // roll cages: a racer shrugs off the traffic it bounces through
    const lane = SLOTS[[0, 1, 3][i]][0];
    car.ai = { kind: 'traffic', dir, lane, node: { k: 0, m: 0 }, route: [], cruise: 0, stuck: 0, honk: 0, panic: 0, turning: false, keep: true, hold: RACE.countdown, race: { turn: RACE.turn } };
    car.ai.route = planRoute(car, def.checkpoints[0], lane);
    traffic.drivers.push(car);
    return { ...r, car, cp: 0, time: null, stuck: 0 };
  });
  sim.activities.races.race = { def, stage: 'countdown', t: 0, cp: 0, time: null, racers, outOfCar: 0, best: state.progress.raceBest[def.id] ?? null };
  say(state.dialogue, [[racers[0].name, racers[0].line], [racers[1].name, racers[1].line]]);
  emit(state, 'raceStart', { name: def.name, entry: def.entry });
}

// How far round the course someone is: checkpoints passed plus the share of the next leg done.
function progressOf(def, cp, x, z) {
  if (cp >= def.checkpoints.length) return cp;
  const to = def.checkpoints[cp];
  const from = cp === 0 ? def.start : def.checkpoints[cp - 1];
  const leg = Math.hypot(to.x - from.x, to.z - from.z) + 1;
  return cp + Math.max(0, 1 - Math.hypot(to.x - x, to.z - z) / leg);
}

export function standings(race, p) {
  const n = race.def.checkpoints.length;
  const rows = race.racers.map((r) => ({ name: r.name, time: r.time, out: r.out, prog: r.time !== null ? n + 1 - r.time / 1e4 : progressOf(race.def, r.cp, r.car.x, r.car.z) }));
  rows.push({ name: 'ANDREI', me: true, time: race.time, prog: race.time !== null ? n + 1 - race.time / 1e4 : progressOf(race.def, race.cp, p.x, p.z) });
  return rows.sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || b.prog - a.prog);
}

// The rivals: a planned route to their next checkpoint, a speed that keeps the race close, and a
// shove back onto the course when they wedge themselves into a wall.
function driveRival(sim, race, r, myProgress, dt) {
  const def = race.def;
  const car = r.car;
  if (r.time !== null || r.out) return;
  if (car.health <= 0 || car.driver !== 'ai') { r.out = true; return; }
  const cp = def.checkpoints[r.cp];
  if (Math.hypot(car.x - cp.x, car.z - cp.z) < RACE.checkpoint) {
    r.cp++;
    if (r.cp >= def.checkpoints.length) {
      r.time = race.t;
      car.ai.hold = 1e9; // over the line: brake and wait for the others
      return;
    }
    car.ai.route = planRoute(car, def.checkpoints[r.cp], car.ai.lane);
  }
  const gap = progressOf(def, r.cp, car.x, car.z) - myProgress;
  const band = gap > 0.8 ? 0.86 : gap < -0.8 ? 1.16 : 1;
  car.ai.cruise = RACE.cruise * r.skill * band * (car.spec.bike ? 0.96 : 1);
  r.stuck = Math.abs(car.forward) < 1 && race.stage === 'racing' ? r.stuck + dt : 0;
  if (r.stuck > RACE.stuckFor) {
    const back = r.cp === 0 ? def.start : def.checkpoints[r.cp - 1];
    const next = def.checkpoints[r.cp];
    placeCar(car, { x: back.x, z: back.z, heading: Math.atan2(next.x - back.x, next.z - back.z) });
    car.ai.route = planRoute(car, next, car.ai.lane);
    r.stuck = 0;
  }
}

function finish(sim, race, place) {
  const { state } = sim;
  const def = race.def;
  const won = place === 1;
  const double = hasPerk(state, 6) ? 2 : 1;
  const pay = (won ? def.prize : place === 2 ? Math.round(def.prize * 0.35) : place === 3 ? def.entry : 0) * double;
  state.money += pay;
  const pr = state.progress;
  const record = pr.raceBest[def.id] === undefined || race.time < pr.raceBest[def.id];
  if (record) pr.raceBest[def.id] = race.time;
  if (won && !pr.racesWon.includes(def.id)) pr.racesWon.push(def.id);
  addRep(state, won ? REP_FOR.raceWin : REP_FOR.race, 'race');
  emit(state, 'raceFinished', { name: def.name, place, of: race.racers.length + 1, pay, time: race.time, record, won: pr.racesWon.length, races: STREET_RACES.length });
  endRace(sim);
}

export function endRace(sim, reason) {
  const races = sim.activities.races;
  const race = races.race;
  if (!race) return;
  // the rivals pull over and get out of the story: their cars stay where they stopped
  for (const r of race.racers) {
    const car = r.car;
    car.persistent = false;
    if (car.driver === 'ai') { car.driver = null; car.ai = null; }
  }
  races.race = null;
  if (reason) emit(sim.state, 'raceLost', { name: race.def.name, reason });
}

export function stepStreetRaces(sim, dt) {
  const { state } = sim;
  const race = sim.activities.races.race;
  if (!race) return;
  const p = state.player;
  const def = race.def;
  race.t += dt;
  if (race.stage === 'countdown') {
    if (p.mode === 'car') Object.assign(p.car.controls, { throttle: 0, brake: 0, steer: 0, handbrake: true });
    for (const r of race.racers) if (r.car.ai) r.car.ai.hold = RACE.countdown - race.t;
    if (race.t >= RACE.countdown) { race.stage = 'racing'; race.t = 0; emit(state, 'raceGo', { name: def.name }); }
    return;
  }
  race.outOfCar = p.mode === 'car' ? 0 : race.outOfCar + dt;
  if (race.outOfCar > RACE.outOfCar) { endRace(sim, 'You left your car on the course. The racers did not wait.'); return; }
  if (p.mode === 'car' && p.car.health <= 8) { endRace(sim, 'Wrecked. The other racers honk as they pass.'); return; }
  if (state.wanted.stars >= 2) { endRace(sim, 'The DPD crashed the party. Everyone scatters.'); return; }
  if (state.story.active) { endRace(sim, 'Charles needs you. The race goes on without you.'); return; }
  if (race.t > RACE.timeLimit) { endRace(sim, 'Out of time. The racers went home for dinner.'); return; }
  const cp = def.checkpoints[race.cp];
  if (p.mode === 'car' && Math.hypot(p.x - cp.x, p.z - cp.z) < RACE.checkpoint) {
    race.cp++;
    if (race.cp < def.checkpoints.length) emit(state, 'raceCheckpoint', { cp: race.cp, of: def.checkpoints.length });
    else {
      race.time = race.t;
      const place = 1 + race.racers.filter((r) => r.time !== null).length;
      finish(sim, race, place);
      return;
    }
  }
  const mine = progressOf(def, race.cp, p.x, p.z);
  for (const r of race.racers) driveRival(sim, race, r, mine, dt);
}

const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export function streetRaceView(sim) {
  const { state } = sim;
  const race = sim.activities.races.race;
  const p = state.player;
  if (!race) {
    const at = raceAtStart(sim);
    if (!at || state.story.active) return null;
    return { hint: { key: 'E', text: `START RACE · ${at.name} · $${at.entry} ENTRY`, at: p.car, crime: false }, objective: { title: `STREET RACE · ${at.name}`, text: `Press E to race. Entry $${at.entry}, first prize $${at.prize}. Best: ${state.progress.raceBest[at.id] !== undefined ? clock(state.progress.raceBest[at.id]) : 'none yet'}` } };
  }
  const def = race.def;
  const n = def.checkpoints.length;
  const rows = standings(race, p);
  const pos = rows.findIndex((r) => r.me) + 1;
  const next = def.checkpoints[Math.min(race.cp, n - 1)];
  const after = def.checkpoints[race.cp + 1];
  const best = race.best !== null ? ` · BEST ${clock(race.best)}` : '';
  const counting = race.stage === 'countdown';
  return {
    objective: { title: `STREET RACE · ${def.name}`, text: counting ? `${Math.ceil(RACE.countdown - race.t)}...` : race.cp === n - 1 ? 'Final stretch: the chequered flag!' : `Checkpoint ${race.cp + 1} of ${n}. Any route you like.` },
    marker: next, markerSize: RACE.checkpoint * 0.55,
    blip: { ...next, kind: 'race', label: race.cp === n - 1 ? 'FINISH' : `CP ${race.cp + 1}` },
    extraBlips: after ? [{ ...after, kind: 'raceNext' }] : [],
    panel: {
      title: `${def.name} · POS ${pos}/${rows.length}`,
      lines: [counting ? `GET READY · ${Math.ceil(RACE.countdown - race.t)}` : `CP ${race.cp}/${n} · ${clock(race.t)}${best}`, rows.map((r, i) => `${i + 1} ${r.name}${r.out ? ' (OUT)' : ''}`).join(' · ')],
    },
    countdown: counting ? Math.ceil(RACE.countdown - race.t) : null,
  };
}
