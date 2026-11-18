// Screenshot mode (?shot=name&seed=n): sets up a seeded scene through the game's own systems,
// runs a fixed number of simulation steps with scripted controls, and leaves the frame on screen
// for tools/take-screenshots.mjs. Loaded only by that query, last in the page's module graph.
import { addWantedStar } from '../systems/wanted.js';
import { spawnPoliceUnit } from '../ai/police.js';
import { steerTowards } from '../ai/traffic.js';
import { addPersonAt } from '../ai/pedestrians.js';
import { groundHeight } from '../world/ground.js';
import { giveWeapon, selectWeapon } from '../combat/weapons.js';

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
  // Cover: a two-star chase up the avenue towards HYPERFLOP Tower at golden hour.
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
  // Driving: flat out west along the beach boulevard into the setting sun.
  drive(api) {
    const { sim } = api;
    sim.state.hour = 17.45;
    const car = putInCar(api, 'sports', 430, 478.25, -Math.PI / 2, 36, '#ffcc00');
    sim.populate(20, 8);
    run(api, 110, () => autopilot(api, car, (c) => ({ x: c.x - 30, z: 478.25 })));
  },
};

// The title screen as a player first sees it, over the golden-hour fly-over.
SHOTS.title = (api) => {
  const { sim } = api;
  sim.state.hour = 17.5;
  api.state.phase = 'title';
  Object.assign(sim.state.player, { x: 14, z: -87 });
  sim.populate(10, 4);
  api.hud.show(false);
  api.title.show(null);
  run(api, 240);
};

export async function runShot(api, name) {
  const shot = SHOTS[name];
  if (!shot) throw new Error(`unknown shot ${name}`);
  api.cam.addShake = () => {};
  document.body.classList.add('shot-mode');
  api.state.phase = 'play';
  api.hud.show(true);
  shot(api);
  api.input.script = null;
  for (let i = 0; i < 3; i++) api.render();
}
