// Screenshot mode (?shot=name&seed=n): sets up a seeded scene through the game's own systems,
// runs a fixed number of simulation steps with scripted controls, and leaves the frame on screen
// for tools/take-screenshots.mjs. Loaded only by that query, last in the page's module graph.
import { addWantedStar, HEAT } from '../systems/wanted.js';
import { spawnPoliceUnit } from '../ai/police.js';
import { steerTowards } from '../ai/traffic.js';
import { addPersonAt } from '../ai/pedestrians.js';
import { groundHeight } from '../world/ground.js';
import { giveWeapon, selectWeapon } from '../combat/weapons.js';
import { attachDriver } from '../ai/traffic.js';
import { DIRS, laneRun, laneOffset, roadCoord, PITCH, CITY_HALF } from '../world/road-network.js';
import { markHot } from '../systems/hot-cars.js';
import { onAir } from '../radio/radio.js';
import { receiveText } from '../story/phone.js';
import { say } from '../story/dialogue.js';
import { DRONES } from '../ai/drones.js';
import { placeRoadblock } from '../ai/roadblocks.js';
import { LAUNCH } from '../world/launch-plan.js';
import { hitPerson } from '../combat/hit-reactions.js';
import { layStrip } from '../ai/police-tactics.js';
import { jobStatsRows } from '../systems/job-stats.js';
import { readSaveCard } from '../systems/save.js';

// A job started the way it starts in play: Andrei walks into its ring in Charles's yard.
function startJobAtYard(api, done) {
  const { state, world } = api.sim;
  state.story.done = done;
  const yard = world.city.landmarks.towYard;
  Object.assign(state.player, { x: yard.gate.x + 5, z: yard.gate.z + 7 });
  run(api, 2);
  state.story.card = null;
  state.phone.call = null;
  state.phone.raisedAt = -99; // Charles's text read, the phone back in the pocket
  state.dialogue.queue.length = 0;
  state.dialogue.line = null;
  return state.story.active;
}

// A Glide robotaxi driving the lane at (x, z) in direction `dirName`, under traffic's own driver.
function robotaxiAt(api, x, z, dirName, lane) {
  return trafficCarAt(api, 'robotaxi', x, z, dirName, lane);
}

// Any traffic car of `type` on that lane, driven by traffic's own driver (lights, queues, turns).
function trafficCarAt(api, type, x, z, dirName, lane) {
  const { sim } = api;
  const dir = DIRS.find((d) => d.name === dirName);
  const along = dir.axis === 'x' ? x : z;
  const prevNode = Math.floor((along + CITY_HALF) / PITCH + (dir.x + dir.z > 0 ? 0 : 1));
  const k = dir.axis === 'x' ? prevNode : Math.round((x + CITY_HALF) / PITCH);
  const m = dir.axis === 'z' ? prevNode : Math.round((z + CITY_HALF) / PITCH);
  const run = laneRun(k, m, dir, lane);
  const off = laneOffset(dir, lane);
  const px = dir.axis === 'z' ? roadCoord(k) + off.x : x;
  const pz = dir.axis === 'x' ? roadCoord(m) + off.z : z;
  const heading = Math.atan2(dir.x, dir.z);
  const car = sim.fleet.spawn(type, px, pz, heading);
  attachDriver(car, { x: px, z: pz, heading, dir, lane, run }, sim.traffic.rng);
  sim.traffic.drivers.push(car);
  return car;
}

// A DitburyOS drone already overhead (screenshot set-up only; in play they launch from afar).
function droneAt(api, x, z, id) {
  api.sim.drones.list.push({ x, z, y: DRONES.altitude, vx: 0, vy: 0, vz: 0, health: DRONES.health, mode: 'hunt', sees: true, spin: id, phase: id * 1.3, id });
}

function putInCar(api, type, x, z, heading, speed, paint) {
  const { sim } = api;
  const car = sim.fleet.spawn(type, x, z, heading, paint);
  car.vx = Math.sin(heading) * speed;
  car.vz = Math.cos(heading) * speed;
  car.forward = speed;
  car.driver = 'player';
  const p = sim.state.player;
  Object.assign(p, { mode: 'car', car, x, z, y: groundHeight(x, z), heading, speed });
  api.cam.yaw = heading;
  api.cam.pitch = 0.14;
  return car;
}

// Drives the player's car along a lane line by setting the same keys a player would press.
function autopilot(api, car, aim) {
  const target = aim(car);
  const s = steerTowards(car, target.x, target.z, 18);
  api.input.script = { forward: 1, left: s < -0.08, right: s > 0.08 };
}

function run(api, steps, each) {
  for (let i = 0; i < steps; i++) {
    each?.(i);
    api.steps(1, false);
  }
}

function policeAt(api, x, z, heading, speed) {
  const car = spawnPoliceUnit(api.sim.police, api.sim.fleet, { x, z }, 0, 1e9);
  if (!car) return null;
  Object.assign(car, { x, z, heading, vx: Math.sin(heading) * speed, vz: Math.cos(heading) * speed, forward: speed });
  car.ai.offRoute = true;
  return car;
}

const SHOTS = {
  // Cover: GHOST CAR at golden hour. Andrei has taken HYPERFLOP's prototype and runs north up
  // the avenue towards the tower with three stars: DitburyOS drones with their spotlights on him,
  // DPD cruisers behind, Glide robotaxis in the traffic ahead.
  ghostChase(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    state.hour = 17.2;
    // the job starts the way it does in play: Andrei walks into its ring in Charles's yard
    state.story.done = ['final-shift', 'cold-start', 'paint-job'];
    state.money = 4150;
    const yard = sim.world.city.landmarks.towYard;
    Object.assign(p, { x: yard.gate.x + 5, z: yard.gate.z + 7 });
    run(api, 2);
    const run3 = state.story.active;
    const ghost = run3.vars.ghost;
    // then straight to the chase: the Ghost is his, three stars on it
    sim.traffic.drivers.splice(sim.traffic.drivers.indexOf(ghost), 1);
    ghost.ai = null;
    sim.fleet.remove(ghost);
    const car = putInCar(api, 'ghost', 1.75, 206, Math.PI, 29, '#1b1f26');
    run3.vars.ghost = car;
    run3.vars.taken = true;
    run3.cars.push(car);
    run3.stage = 2;
    markHot(car, state.time - 60, true); // taken a minute ago: its plates are already flagged
    addWantedStar(state, 0, 'Stole the HYPERFLOP Ghost prototype', car.x, car.z, 3);
    state.story.card = null;
    state.phone.call = null;
    state.dialogue.queue.length = 0;
    state.dialogue.line = null;
    sim.populate(26, 10);
    for (const c of sim.traffic.drivers.slice()) {
      if (c.type !== 'robotaxi' && Math.abs(c.x) < 12 && c.z > 90 && c.z < 240) { c.driver = null; sim.fleet.remove(c); }
    }
    robotaxiAt(api, 5.25, 150, 'north', 1);
    robotaxiAt(api, -1.75, 112, 'south', 0);
    robotaxiAt(api, -5.25, 160, 'south', 1);
    policeAt(api, 1.75, 238, Math.PI, 30);
    policeAt(api, 5.25, 252, Math.PI, 30);
    policeAt(api, -5.25, 152, 0.05, 9);
    // the drones come down the avenue at him, so they are in front of the camera
    droneAt(api, -3, 138, 1);
    droneAt(api, 9, 124, 2);
    run(api, 46, (i) => {
      autopilot(api, car, (c) => ({ x: 1.75, z: c.z - 30 }));
      if (i === 30) say(state.dialogue, [['DITBURYOS', 'CITIZEN, PLEASE HOLD STILL FOR YOUR COMPLIMENTARY ARREST.']]);
    });
  },
  // GHOST CAR on the Sunpier beach boulevard at sunset, seen from the game's standard chase camera:
  // Andrei runs HYPERFLOP's black prototype west into the low sun at five stars. The boulevard is a
  // long vista ahead, the boardwalk and the bay on his left, the neon hotels on his right; DPD Air
  // One small and low over the road ahead with its light on him, a roadblock and its spike strip at
  // the next crossing, drones sweeping in, a cruiser on each side, people running off the pavements.
  boulevardChase(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    // the settings a new player starts with: STANDARD car camera, HUD SIZE normal
    api.useSettings({ camera: 'standard', hudSize: 'normal' });
    state.hour = 17.95;
    state.story.done = ['final-shift', 'cold-start', 'paint-job'];
    state.money = 4150;
    const yard = sim.world.city.landmarks.towYard;
    Object.assign(p, { x: yard.gate.x + 5, z: yard.gate.z + 7 });
    run(api, 2);
    // dispatch blocked the next crossing west while he was still far off
    placeRoadblock(sim, { node: { x: 384, z: 480 }, sx: -1, sz: 0 });
    const job = state.story.active;
    const ghost = job.vars.ghost;
    sim.traffic.drivers.splice(sim.traffic.drivers.indexOf(ghost), 1);
    ghost.ai = null;
    sim.fleet.remove(ghost);
    const car = putInCar(api, 'ghost', 454, 478.25, -Math.PI / 2, 30, '#1b1f26');
    job.vars.ghost = car;
    job.vars.taken = true;
    job.cars.push(car);
    job.stage = 2;
    markHot(car, state.time - 60, true);
    addWantedStar(state, 0, 'Stole the HYPERFLOP Ghost prototype', car.x, car.z, 3);
    addWantedStar(state, 1, 'Shot down a DitburyOS drone', car.x, car.z);
    addWantedStar(state, 1, 'Running the lockdown', car.x, car.z);
    // at five stars the roadblock's crew lays its spike strip
    for (const b of sim.roadblocks.list) b.strip = layStrip(b, state.wanted.stars);
    state.story.card = null;
    state.phone.call = null;
    state.dialogue.queue.length = 0;
    state.dialogue.line = null;
    sim.populate(26, 12);
    // a clear road ahead, so the vista runs to the sun: only Glide robotaxis keep going
    for (const c of sim.traffic.drivers.slice()) {
      if (c.type !== 'robotaxi' && c.z > 468 && c.z < 492 && c.x > 300 && c.x < 500) { c.driver = null; sim.fleet.remove(c); }
    }
    robotaxiAt(api, 352, 480, 'east', 0);
    robotaxiAt(api, 330, 480, 'west', 0);
    // people on the boardwalk and the hotel pavement up ahead, running from the sirens
    for (const [x, z, flee] of [[402, 490.2, 1], [409, 491.6, 0], [416, 489.4, 1], [396, 493.8, 1], [421, 492.4, 0],
      [405, 470.6, 1], [412, 471.4, 0], [419, 470.2, 1], [398, 471.8, 0]]) {
      const ped = addPersonAt(sim.crowd, x, z, z > 480 ? 0.6 : Math.PI - 0.6, flee ? 'flee' : 'walk');
      ped.threat = { x: x + 8, z: 480 };
      ped.timer = 4;
    }
    // Air One over the boardwalk with its searchlight on the Ghost, a cruiser alongside on the
    // hotel side, one on his bumper, drones coming in over the road and the beach
    sim.helicopter.list.push({ id: 0, x: 334, y: 22, z: 490, vx: 0, vy: 0, vz: 0, heading: Math.PI / 2, tilt: 0.1, bank: 0.15, rotor: 0, health: 220, mode: 'hunt', sees: true, fireTimer: 0.5, spinRate: 0, flinch: 0 });
    policeAt(api, 444, 474.75, -Math.PI / 2, 33);
    policeAt(api, 472, 478.25, -Math.PI / 2, 31);
    droneAt(api, 376, 482, 1);
    droneAt(api, 362, 488, 2);
    run(api, 46, (i) => {
      autopilot(api, car, (c) => ({ x: c.x - 30, z: 478.25 }));
      if (i === 30) say(state.dialogue, [['AIR ONE', 'THIS IS DPD AIR ONE. STOP THE VEHICLE. OUR FUEL IS NOT CHEAP.']]);
    });
    // Air One comes down low over the road ahead, nose towards him, its light on the Ghost
    Object.assign(sim.helicopter.list[0], { x: 386, y: 15, z: 477, heading: Math.PI / 2 + 0.5, tilt: 0.14, bank: 0.22, sees: true });
    // the fifth star came a while ago: its banner and the notice cards have had their moment,
    // and the sky over the road is clear for Air One
    state.wanted.raised.at -= 30;
    api.hud.feed.clear();
  },
  // On foot downtown on a sunny afternoon: Andrei carjacks a car waiting at a red light. He is
  // still standing in its open door as its driver hits the tarmac beside him, people on the
  // pavement run, the queue of traffic behind waits, and a witness's call brings the first star.
  streetJack(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    api.useSettings({ camera: 'standard', hudSize: 'large' });
    state.hour = 15.4;
    state.story.done = ['final-shift', 'cold-start'];
    state.money = 2150;
    Object.assign(p, { mode: 'foot', x: -10, z: 112, heading: Math.PI });
    p.y = groundHeight(p.x, p.z);
    sim.populate(32, 16);
    // ten seconds of an ordinary afternoon: the lights change and queues form at the crossings
    run(api, 600);
    // the car he picks: the nearest one standing at a light with somebody at the wheel
    const waiting = sim.traffic.drivers.filter((c) => c.driver === 'ai' && !c.spec.robot && !c.spec.bike && Math.abs(c.forward) < 1);
    waiting.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    const car = waiting[0];
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    // he walks up to the driver's door (outwards from the driver's side is (fz, -fx))
    Object.assign(p, { x: car.x + fz * 1.9 + fx * 0.3, z: car.z - fx * 1.9 + fz * 0.3, heading: car.heading - Math.PI / 2 });
    p.y = groundHeight(p.x, p.z);
    // people on the pavement beside him, about their afternoon
    for (const [along, out] of [[-6, 6.5], [-2.5, 7.2], [3, 6.8], [7, 7.4], [10, 6.4], [-9, 7.6], [5, 8.4]]) {
      addPersonAt(sim.crowd, car.x + fx * along + fz * out, car.z + fz * along - fx * out, car.heading + (along > 0 ? Math.PI : 0), 'walk');
    }
    // the cross street has the green: cars rolling through the junction he is waiting at
    const node = { x: roadCoord(Math.round((car.x + CITY_HALF) / PITCH)), z: roadCoord(Math.round((car.z + CITY_HALF) / PITCH)) };
    const cross = car.ai.dir.axis === 'z' ? ['east', 'west'] : ['south', 'north'];
    for (const [dirName, before, lane, type] of [[cross[0], 9, 0, 'taxi'], [cross[0], 26, 1, 'van'], [cross[1], 4, 0, 'sedan'], [cross[1], 19, 1, 'hatch'], [cross[1], 34, 0, 'robotaxi']]) {
      const d = DIRS.find((q) => q.name === dirName);
      trafficCarAt(api, type, node.x - d.x * before, node.z - d.z * before, dirName, lane);
    }
    // the camera behind his shoulder, looking across the car's roof and on past its bonnet
    api.cam.yaw = car.heading - Math.PI / 2 + 0.55;
    api.cam.pitch = 0.1;
    run(api, 20);
    api.input.script = { 'tap:enterExit': 1 };
    run(api, 1);
    api.input.script = null;
    // the pull: halfway through it the driver comes out
    for (let i = 0; i < 90 && !car.pulledOut; i++) run(api, 1);
    // the witness on the pavement gets straight through to the DPD (in play the call takes a few
    // seconds); if the dice said nobody rang, the shot makes the call itself
    const calls = state.wanted.calls;
    if (calls.length) for (const c of calls) c.at = state.time;
    else addWantedStar(state, 1, 'Vehicle theft', car.x, car.z);
    // a quarter of a second on: the driver down on the tarmac, Andrei still in the door
    run(api, 15);
  },
  // Shot 2: PAINT JOB passed in Charles's yard: the job card with the pay and the story count,
  // Charles's texts on the phone, the resprayed Velora behind Andrei.
  jobDone(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    state.hour = 17.55;
    state.story.done = ['final-shift', 'cold-start', 'paint-job'];
    state.money = 3500;
    state.stats.carsStolen = 4;
    const yard = sim.world.city.landmarks.towYard;
    const g = yard.garage;
    sim.fleet.spawn('sedan', g.x - 3.2, g.z - 3, 0.35, '#ff7a5c').persistent = true;
    Object.assign(p, { x: g.x + 1.2, z: g.z - 9, heading: Math.PI * 0.95 });
    p.y = groundHeight(p.x, p.z);
    api.cam.yaw = Math.PI * 0.92;
    api.cam.pitch = 0.12;
    sim.populate(10, 6);
    receiveText(state.phone, 'CHARLES', 'New colour, new plates, same car. Bring it home.', state.time - 40);
    run(api, 30);
    receiveText(state.phone, 'GLIDE', 'We miss you, Andrei! Rate your last 11,402 rides? Tap 5 stars.', state.time);
    receiveText(state.phone, 'CHARLES', 'The client says it was always that colour. Ghost Car is next, when you are ready.', state.time);
    state.story.card = { kind: 'passed', title: 'PAINT JOB', lines: ['+$2,000', 'Story 3/8'], time: state.time - 1.2 };
    run(api, 20);
  },
  // LIVE FIRE after dark: Andrei close in on a MADDOX SECURE guard with the Wasp SMG at the
  // DitburyOS launch, both firing, the LED wall and the stage lights behind them, the crowd
  // scattering, Preston running off his own stage, the guard list and the objective.
  liveFire(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    api.useSettings({ hudSize: 'large' });
    state.hour = 19.35;
    state.money = 6650;
    startJobAtYard(api, ['final-shift', 'cold-start', 'paint-job', 'ghost-car']);
    giveWeapon(p.arsenal, 'smg', 96);
    selectWeapon(p.arsenal, 'smg');
    // at the back of the crowd for the keynote (long enough for the district name to fade)
    Object.assign(p, { mode: 'foot', x: LAUNCH.front.x - 1.5, z: LAUNCH.front.z - 16, heading: 0, health: 81, armor: 64 });
    p.y = groundHeight(p.x, p.z);
    sim.populate(14, 8);
    run(api, 320);
    // the front row: Preston points him out and MADDOX SECURE draws
    Object.assign(p, { x: LAUNCH.front.x - 1.5, z: LAUNCH.front.z - 1 });
    run(api, 3);
    // a few seconds in: two guards already down on the sand, Preston halfway off his stage
    for (const k of [0, 4]) hitPerson(sim, sim.security.guards[k], 'guard', 999, 'body', 0, 1, true);
    Object.assign(p, { x: LAUNCH.front.x - 1.5, z: LAUNCH.front.z - 9.5, heading: 0.12 });
    api.cam.yaw = 0.12;
    api.cam.pitch = 0.02;
    const hipFire = (i) => {
      api.cam.yaw = 0.12;
      api.cam.pitch = 0.02;
      api.input.script = { aim: 1, fire: i % 16 < 4 ? 1 : 0 };
    };
    run(api, 110, hipFire);
    // in close: two guards still fighting have fallen back to the crowd barrier in front of the
    // stage, Andrei is five metres off in the emptied audience with a fresh clip in the Wasp, so
    // both men fill the frame with the LED wall and the stage lights behind them
    const fighting = sim.security.guards.filter((g) => g.mode === 'gunfight');
    const spots = [{ x: LAUNCH.x - 0.8, z: LAUNCH.barrierZ + 1.2 }, { x: LAUNCH.x - 3.2, z: LAUNCH.barrierZ + 1.5 }];
    // they hold their ground at the barrier (in play they strafe along it)
    const holdBarrier = () => fighting.slice(0, 2).forEach((g, i) => Object.assign(g, spots[i], { vx: 0, vz: 0 }));
    holdBarrier();
    const target = fighting[0];
    Object.assign(p, { x: LAUNCH.x - 2.6, z: LAUNCH.barrierZ - 3.6 });
    p.y = groundHeight(p.x, p.z);
    p.arsenal.clip.smg = 32;
    const onTarget = (i) => {
      holdBarrier();
      if (target) {
        api.cam.yaw = Math.atan2(target.x - p.x, target.z - p.z) - 0.06;
        p.heading = api.cam.yaw;
      }
      api.cam.pitch = 0.04;
      api.input.script = { aim: 1, fire: i % 12 < 5 ? 1 : 0 };
    };
    run(api, 24, onTarget);
    // stop on a frame where the guard in his sights has just fired and Andrei is between bursts,
    // so his own muzzle flash does not hide the man he is aiming at
    const fresh = (by, s = 0.05, from = null) => state.shots.some((shot) => shot.by === by && state.time - shot.time < s
      && (!from || Math.hypot(shot.x0 - from.x, shot.z0 - from.z) < 1.5));
    for (let i = 0; i < 300 && !(fresh('guard', 0.05, target) && !fresh('player', 0.03)); i++) run(api, 1, () => onTarget(i));
  },
  // OPEN SOURCE passed on the Sunpier boulevard at dusk: every board along the beach shows
  // Preston's leaked chat, the job card with the pay and the story count, Charles's text, and
  // Radio Ditbury breaking the news.
  leakDone(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    state.hour = 18.35;
    state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car', 'live-fire', 'open-source'];
    state.money = 14150;
    state.stats.carsStolen = 7;
    // the guns he has picked up by now: the Bayline 9, the Wasp from the yard, Rick's Breaker 12
    giveWeapon(p.arsenal, 'pistol', 36);
    giveWeapon(p.arsenal, 'smg', 96);
    giveWeapon(p.arsenal, 'shotgun', 12);
    selectWeapon(p.arsenal, 'pistol');
    // east along the boardwalk: the leaked boards on the sand to the right of the card
    Object.assign(p, { mode: 'foot', x: 96, z: 484, heading: 1.75 });
    p.y = groundHeight(p.x, p.z);
    api.cam.yaw = 1.75;
    api.cam.pitch = -0.1;
    sim.populate(18, 10);
    run(api, 400);
    say(state.dialogue, [['RADIO DITBURY', "Breaking news: every billboard in Ditbury is showing what looks like Preston Maddox's private chat."]]);
    // the job as it went: 6:52 on the clock, two drones shot down on the way out (15 of 24 shots
    // home), 4.3 km of driving, three stars at worst, a $540 combo shaking them, 180 REP of fares
    const s = state.stats;
    const job = { at: state.time - 412, shots: s.shotsFired - 24, hits: s.shotsHit - 15, downed: -2, distance: (p.driveDistance ?? 0) - 4300, rep: state.progress.rep - 180, stars: 3, combo: 540 };
    state.story.card = {
      kind: 'passed', title: 'OPEN SOURCE', lines: ['+$3,500', 'Story 6/8'], time: state.time - 1.2, stats: jobStatsRows(job, state, 3500),
      next: { label: 'NEXT · JOB 7/8', title: 'BLACK TIE', line: "Take a speedboat to Preston Maddox's yacht party and lift the master keycard." },
    };
    run(api, 20);
  },
  // BLACK TIE at night: Andrei among Preston's guests on GOLDEN PARACHUTE's party deck, looking
  // past Preston and MADDOX SECURE to the neon hotels across the water.
  blackTie(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    state.hour = 21.2;
    state.money = 14150;
    startJobAtYard(api, ['final-shift', 'cold-start', 'paint-job', 'ghost-car', 'live-fire', 'open-source']);
    // he came out by speedboat, nosed in at her stern, and steps aboard the way a player does
    putInCar(api, 'speedboat', 440.6, 676, Math.PI / 2, 0, '#ff3b30');
    run(api, 2);
    sim.leaveCar();
    run(api, 2);
    state.dialogue.queue.length = 0;
    Object.assign(p, { x: 455.5, z: 679.2, heading: Math.PI + 0.5 });
    p.y = groundHeight(p.x, p.z);
    api.cam.yaw = Math.PI + 0.62;
    api.cam.pitch = 0.04;
    sim.populate(10, 6);
    run(api, 260);
    state.phone.raisedAt = -99;
    say(state.dialogue, [['PRESTON', 'To DitburyOS! And to the drivers, who will never notice!']]);
    run(api, 20);
  },
  // Old cover: a two-star chase up the avenue towards HYPERFLOP Tower at golden hour.
  chase(api) {
    const { sim } = api;
    const { state } = sim;
    state.hour = 16.7;
    const car = putInCar(api, 'sports', 1.75, 170, Math.PI, 27, '#ff3b30');
    sim.populate(30, 8);
    addWantedStar(state, 1, 'Vehicle theft', car.x, car.z);
    addWantedStar(state, 1, 'Ramming a patrol car', car.x, car.z);
    policeAt(api, -1.75, 112, 0.04, 18);
    policeAt(api, -5.6, 128, -0.06, 16);
    policeAt(api, 5.25, 196, Math.PI, 28);
    policeAt(api, 1.75, 214, Math.PI, 28);
    run(api, 54, () => autopilot(api, car, (c) => ({ x: 1.75, z: c.z - 30 })));
  },
  // On foot: Andrei on the Sunpier boardwalk, the pier and Ferris wheel ahead.
  foot(api) {
    const { sim } = api;
    const { state } = sim;
    state.hour = 17.7;
    const p = state.player;
    Object.assign(p, { x: 272, z: 489.5, heading: 0.45 });
    p.y = groundHeight(p.x, p.z);
    api.cam.yaw = 0.62;
    api.cam.pitch = 0.08;
    sim.populate(6, 4);
    const rng = sim.rng;
    for (let k = 0; k < 14; k++) {
      const x = 262 + rng.next() * 60;
      const z = 488 + rng.next() * 6;
      const ped = addPersonAt(sim.crowd, x, z, rng.next() * 6.28, 'idle');
      ped.timer = 99;
    }
    run(api, 70, () => { api.input.script = { forward: 1 }; });
  },
  // Gunfight: three stars on the avenue below HYPERFLOP Tower. Andrei aims the Wasp SMG over his
  // shoulder at DPD officers firing from behind their cruisers.
  gunfight(api) {
    const { sim } = api;
    const { state } = sim;
    state.hour = 17.35;
    const p = state.player;
    Object.assign(p, { x: -9.2, z: 58, heading: Math.PI, health: 72, armor: 55 });
    p.y = groundHeight(p.x, p.z);
    giveWeapon(p.arsenal, 'pistol', 36);
    giveWeapon(p.arsenal, 'smg', 128);
    selectWeapon(p.arsenal, 'smg');
    api.cam.yaw = 2.75;
    api.cam.pitch = 0.18;
    sim.populate(14, 10);
    // an empty avenue: drivers already close by would roll through the frame
    for (const car of sim.traffic.drivers) {
      if (Math.hypot(car.x - p.x, car.z - p.z) > 100) continue;
      car.driver = null;
      sim.fleet.remove(car);
    }
    sim.fleet.spawn('sedan', -5.6, 53.5, 0.12, '#2e86de');
    addWantedStar(state, 3, 'Shooting at the DPD', p.x, p.z);
    policeAt(api, 2, 35, Math.PI * 0.62, 0);
    policeAt(api, -4.5, 29, -Math.PI * 0.3, 0);
    // the mouse goes to the nearest officer standing up in the open, like a player picking a target
    const aimAtCops = (i) => {
      let best = null;
      let bd = 40;
      for (const o of sim.police.officers) {
        const d = Math.hypot(o.x - p.x, o.z - p.z) + (o.crouch > 0.5 ? 30 : 0);
        if (o.mode === 'gunfight' && d < bd) { bd = d; best = o; }
      }
      if (best) api.cam.yaw = Math.atan2(best.x - p.x, best.z - p.z) + 0.03;
      api.cam.pitch = 0.18;
      api.input.script = { aim: 1, fire: best && i > 150 ? 1 : 0 };
    };
    run(api, 230, aimAtCops);
    // stop on a frame with both sides' tracers in the air and an officer locked
    const fresh = (by) => state.shots.some((s) => s.by === by && state.time - s.time < 0.034);
    for (let i = 0; i < 300 && !(fresh('police') && fresh('player') && p.aim.target); i++) run(api, 1, () => aimAtCops(999));
  },
  // Night on Sunpier: east along the beach boulevard under the hotels' neon, the lit billboards
  // on the sand, the pier's string lights and the Ferris wheel ahead, a DPD cruiser behind.
  neonNight(api) {
    const { sim } = api;
    const { state } = sim;
    state.hour = 21.6;
    const car = putInCar(api, 'sports', 96, 481.75, Math.PI / 2, 24, '#ff3b8b');
    sim.populate(24, 10);
    addWantedStar(state, 1, 'Speeding past a DPD cruiser', car.x, car.z);
    policeAt(api, 70, 481.75, Math.PI / 2, 24);
    run(api, 120, () => autopilot(api, car, (c) => ({ x: c.x + 30, z: 481.75 })));
    api.cam.pitch = 0.06;
    run(api, 8, () => autopilot(api, car, (c) => ({ x: c.x + 30, z: 481.75 })));
  },
  // The city map (M) after LIVE FIRE: five jobs ticked where they happened, OPEN SOURCE next at
  // Charles's yard with the GPS route from Sunpier, two stars and the DPD's search zone, every side
  // activity's place, the posters left in each district, and how much of Ditbury is done.
  cityMap(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    state.hour = 18.4;
    state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car', 'live-fire'];
    state.money = 14150;
    giveWeapon(p.arsenal, 'pistol', 48);
    giveWeapon(p.arsenal, 'smg', 128);
    const car = putInCar(api, 'sports', 330, 478.25, -Math.PI / 2, 22, '#ff3b30');
    sim.populate(20, 8);
    addWantedStar(state, 2, 'Speeding past a DPD cruiser', car.x, car.z);
    run(api, 90, () => autopilot(api, car, (c) => ({ x: c.x - 30, z: 478.25 })));
    // out of their sight now: the units search round where they last saw him
    Object.assign(state.wanted, { seen: false, tracked: 0, unseen: 4, search: { x: car.x + 30, z: 455, r: HEAT.searchRadius(2) } });
    api.openMap();
  },
  // The pause menu's STATS page after OPEN SOURCE: 6/8 jobs, the completion ring and checklist,
  // the career numbers, over the boardwalk at dusk.
  stats(api) {
    const { sim } = api;
    const { state } = sim;
    const p = state.player;
    state.hour = 18.5;
    state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car', 'live-fire', 'open-source'];
    state.money = 14150;
    Object.assign(state.stats, { carsStolen: 23, bestChaseSeconds: 214, officersDowned: 17, dronesDowned: 6, headshots: 31, timesBooked: 2, timesFlatlined: 3 });
    p.driveDistance = 61400;
    giveWeapon(p.arsenal, 'pistol', 36);
    giveWeapon(p.arsenal, 'smg', 96);
    giveWeapon(p.arsenal, 'shotgun', 12);
    Object.assign(p, { mode: 'foot', x: 96, z: 484, heading: 1.75 });
    api.cam.yaw = 1.75;
    sim.populate(18, 10);
    run(api, 120);
    api.save();
    api.pauseGame();
  },
  // Driving: flat out west along the beach boulevard into the setting sun.
  drive(api) {
    const { sim } = api;
    sim.state.hour = 17.45;
    const car = putInCar(api, 'sports', 430, 478.25, -Math.PI / 2, 36, '#ffcc00');
    sim.populate(20, 8);
    run(api, 110, () => autopilot(api, car, (c) => ({ x: c.x - 30, z: 478.25 })));
  },
};

// The title screen as a returning player sees it, over the fly-over at sunset: the sun on the
// bay's horizon, the city's lights coming on, and the SAVE FILE card of a game saved at Andrei's
// flat after OPEN SOURCE (6/8, $14,150, REP 4 FIXER, BLACK TIE next).
SHOTS.title = (api) => {
  const { sim } = api;
  const { state } = sim;
  state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car', 'live-fire', 'open-source'];
  state.money = 14150;
  state.hour = 18.47;
  Object.assign(state.player, { x: sim.world.city.landmarks.safehouse.x, z: sim.world.city.landmarks.safehouse.z });
  giveWeapon(state.player.arsenal, 'pistol', 36);
  giveWeapon(state.player.arsenal, 'smg', 96);
  api.save();
  state.hour = 18.62;
  api.state.phase = 'title';
  Object.assign(state.player, { x: 14, z: -87 });
  sim.populate(10, 4);
  api.hud.show(false);
  api.title.show(readSaveCard());
  run(api, 240);
};

// The record a player would have by each staged scene: STREET REP from the jobs passed so far
// (an eighth of their pay) plus the side activities' own REP, and those activities' counters.
const posters = (n) => Array.from({ length: n }, (_, i) => (i * 7) % 24);
const SHOT_RECORDS = {
  // GHOST CAR: 3 jobs (450) + 6 fares (360) + a race won (300) + 3 exports (450) + 7 posters (280)
  boulevardChase: { rep: 1840, fares: 6, bestStreak: 3, faresEarned: 520, racesWon: ['harbor-loop'], exported: ['hatch', 'van', 'taxi'], posters: posters(7) },
  // between COLD START and PAINT JOB: 2 jobs (250) + 2 fares (120) + an export (150) + 3 posters (120)
  streetJack: { rep: 640, fares: 2, bestStreak: 1, faresEarned: 150, racesWon: [], exported: ['hatch'], posters: posters(3) },
  // LIVE FIRE: 4 jobs (825) + 9 fares + 2 races won and one lost + 4 exports + 11 posters
  liveFire: { rep: 3095, fares: 9, bestStreak: 4, faresEarned: 790, racesWon: ['harbor-loop', 'sunpier-sprint'], exported: ['hatch', 'van', 'taxi', 'sedan'], posters: posters(11) },
  // the map after LIVE FIRE: 5 jobs (1325) + 11 fares + 2 races + 5 exports + 13 posters, two upgrades
  cityMap: { rep: 3960, fares: 11, bestStreak: 4, faresEarned: 980, racesWon: ['harbor-loop', 'sunpier-sprint'], exported: ['hatch', 'van', 'taxi', 'sedan', 'bike'], posters: posters(13), upgrades: { engine: 1, armour: 1, grip: 0 }, bestCombo: 1375, bestComboMult: 5 },
  // the STATS page: the same record, with upgrades and a best combo
  stats: { rep: 5042, fares: 14, bestStreak: 5, faresEarned: 1260, racesWon: ['harbor-loop', 'sunpier-sprint', 'heights-climb'], exported: ['hatch', 'van', 'taxi', 'sedan', 'bike', 'truck'], posters: posters(16), upgrades: { engine: 2, armour: 1, grip: 1 }, bestCombo: 1375, bestComboMult: 4 },
  // the title's save: the same record as OPEN SOURCE passed, two upgrades fitted
  title: { rep: 5042, fares: 14, bestStreak: 5, faresEarned: 1260, racesWon: ['harbor-loop', 'sunpier-sprint', 'heights-climb'], exported: ['hatch', 'van', 'taxi', 'sedan', 'bike', 'truck'], posters: posters(16), upgrades: { engine: 2, armour: 1, grip: 1 } },
  // OPEN SOURCE passed: 6 jobs (1762) + 14 fares + all 3 races + 6 exports + 16 posters
  leakDone: { rep: 5042, fares: 14, bestStreak: 5, faresEarned: 1260, racesWon: ['harbor-loop', 'sunpier-sprint', 'heights-climb'], exported: ['hatch', 'van', 'taxi', 'sedan', 'bike', 'truck'], posters: posters(16) },
};

export async function runShot(api, name) {
  const shot = SHOTS[name];
  if (!shot) throw new Error(`unknown shot ${name}`);
  api.cam.addShake = () => {};
  document.body.classList.add('shot-mode');
  api.state.phase = 'play';
  api.hud.show(true);
  Object.assign(api.state.progress, structuredClone(SHOT_RECORDS[name] ?? {}));
  shot(api);
  // &hour=21 re-lights a finished shot at another time of day, for look checks
  const hour = new URLSearchParams(location.search).get('hour');
  if (hour !== null) api.state.hour = Number(hour);
  // the car radio on a station that is playing a song at this moment, so its panel names one
  const playing = [0, 1, 2].find((i) => onAir(i, api.state.time).seg.kind === 'song');
  api.radio.station = playing ?? 0;
  api.input.script = null;
  for (let i = 0; i < 3; i++) api.render();
}
