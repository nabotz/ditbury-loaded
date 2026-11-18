// One simulation step of Ditbury, systems in a fixed order: Andrei (on foot, getting in, or at
// the wheel) and his fists or gun, traffic drivers, the police and their gunfire, every car's
// physics, the crowd, hit reactions, pick-ups, the wanted level, then the consequences of what
// happened this step (crimes reported, people scared, officers down, arrests, FLATLINED).
import { createWanted, stepWanted } from '../systems/wanted.js';
import { reportCrime } from '../systems/crimes.js';
import { createPolice, stepPolice, policeWitness } from '../ai/police.js';
import { createTraffic, stepTraffic, spawnTrafficCar, panicTraffic, TRAFFIC } from '../ai/traffic.js';
import { createCrowd, stepCrowd, spawnPedestrian, scarePeople, CROWD } from '../ai/pedestrians.js';
import { canCarjack, startCarjack, finishCarjack } from '../vehicles/carjack.js';
import { createFleet } from '../vehicles/vehicles.js';
import { findCarToEnter, startEntering, stepEnterExit } from '../vehicles/enter-exit.js';
import { stepOnFoot } from '../player/on-foot.js';
import { playerCarControls, rideAlong } from '../player/driving.js';
import { stepPlayerCombat } from '../combat/player-combat.js';
import { stepPoliceGunfire } from '../combat/police-gunfire.js';
import { stepReactions } from '../combat/hit-reactions.js';
import { createTargets } from '../combat/targets.js';
import { createPickups, stepPickups, dropRounds } from '../combat/weapon-pickups.js';
import { createGameState, CLOCK_RATE } from '../core/game-state.js';
import { createRng } from '../core/seeded-rng.js';

export function createSimulation(scene, world, seed, carMeshes) {
  const home = world.city.landmarks.safehouse;
  const state = createGameState(seed, { x: home.x, z: home.z, heading: Math.PI });
  state.wanted = createWanted();
  const fleet = createFleet(scene, carMeshes);
  for (const spot of world.city.parking) fleet.spawn(spot.type, spot.x, spot.z, spot.heading).persistent = true;
  const traffic = createTraffic(createRng(seed * 13 + 5));
  const crowd = createCrowd(scene, createRng(seed * 17 + 3));
  const police = createPolice(scene, createRng(seed * 23 + 11));
  const sim = { state, world, fleet, traffic, crowd, police, rng: createRng(seed * 29 + 7), lastRam: -9 };
  sim.shootables = createTargets(state, crowd, police);
  sim.pickups = createPickups(world.city.landmarks);
  sim.populate = (minCar = 18, minPed = 6) => {
    for (let i = traffic.drivers.length; i < TRAFFIC.count; i++) spawnTrafficCar(traffic, fleet, state.player, minCar);
    for (let i = crowd.peds.length; i < CROWD.count; i++) spawnPedestrian(crowd, state.player, minPed);
  };
  // `aimRay` is the camera's centre ray: where the crosshair points
  sim.step = (input, cameraYaw, dt, aimRay) => stepSimulation(sim, input, cameraYaw, dt, aimRay);
  return sim;
}

export function stepSimulation(sim, input, cameraYaw, dt, aimRay) {
  const { state, world, fleet, traffic, crowd, police } = sim;
  state.time += dt;
  state.hour = (state.hour + CLOCK_RATE * dt) % 24;
  const p = state.player;

  if (p.mode === 'foot') {
    stepOnFoot(p, input, cameraYaw, world, dt);
    if (!(p.dying > 0) && input.tapped('enterExit')) {
      const car = findCarToEnter(p, fleet);
      if (car && canCarjack(car)) startCarjack(state, car);
      else if (car && !car.driver) startEntering(state, car);
    }
  } else {
    stepEnterExit(state, input, fleet, world, dt);
  }
  stepPlayerCombat(sim, input, aimRay, dt);
  stepTraffic(traffic, state, world, fleet, crowd.peds, dt);
  const seen = stepPolice(police, state, world, fleet, dt);
  stepPoliceGunfire(sim, dt);
  if (p.mode === 'car') {
    if (p.dying > 0) Object.assign(p.car.controls, { throttle: 0, brake: 1, steer: 0 });
    else playerCarControls(input, p.car, dt);
  }
  fleet.step(state, world, dt);
  if (p.mode === 'car') rideAlong(p, p.car, dt);
  stepCrowd(crowd, state, world, fleet, dt);
  stepReactions(sim, dt);
  stepPickups(sim.pickups, state, dt);
  stepWanted(state, seen, dt);
  handleConsequences(sim);
}

// Is anyone (a bystander or the DPD) close enough to hear a shot at (x, z)?
function heardBy(sim, x, z, radius) {
  for (const ped of sim.crowd.peds) if (ped.mode !== 'gone' && Math.abs(ped.x - x) < radius && Math.abs(ped.z - z) < radius) return true;
  return policeWitness(sim.police, sim.world, x, z);
}

function handleConsequences(sim) {
  const { state, world, traffic, crowd, police } = sim;
  const witness = (x, z) => policeWitness(police, world, x, z);
  for (const e of state.events) {
    switch (e.type) {
      case 'enterCar':
        if (e.jacked) finishCarjack(state, e.car, crowd);
        if (e.car.type === 'police') reportCrime(state, 'stealPoliceCar', e.car.x, e.car.z, true, sim.rng);
        break;
      case 'carjack':
        e.report = reportCrime(state, 'carjack', e.x, e.z, witness(e.x, e.z), sim.rng);
        break;
      case 'pedHit':
        if (e.byPlayer) e.report = reportCrime(state, 'hitPedestrian', e.x, e.z, witness(e.x, e.z), sim.rng);
        break;
      case 'officerHit':
        if (e.byPlayer) reportCrime(state, 'hitOfficer', e.x, e.z, true, sim.rng);
        scarePeople(crowd, e.x, e.z, 25, 7);
        break;
      case 'gunshot':
        scarePeople(crowd, e.x, e.z, 45, 9);
        panicTraffic(traffic, e.x, e.z, 55, 6);
        if (e.byPlayer && heardBy(sim, e.x, e.z, 40)) e.report = reportCrime(state, 'gunfire', e.x, e.z, witness(e.x, e.z), sim.rng);
        break;
      case 'personHit':
        if (!e.byPlayer) break;
        if (e.kind === 'ped') e.report = reportCrime(state, e.how === 'punch' ? 'assault' : 'shootCivilian', e.x, e.z, witness(e.x, e.z), sim.rng);
        else if (e.kind === 'officer') reportCrime(state, e.how === 'punch' ? 'hitOfficer' : e.killed ? 'downOfficer' : 'shootOfficer', e.x, e.z, true, sim.rng);
        if (e.killed && e.kind === 'officer') state.stats.officersDowned++;
        if (e.killed && e.kind === 'ped') state.stats.peopleKnocked++;
        break;
      case 'officerDown':
        dropRounds(sim.pickups, e.x + 0.7, e.z + 0.3, 'pistol', 12);
        break;
      case 'crash': {
        if (e.impact > 6) {
          scarePeople(crowd, e.x, e.z, 16 + e.impact, 6);
          panicTraffic(traffic, e.x, e.z, 30, 4);
        }
        const rammed = e.other && ((e.car.driver === 'player' && e.other.driver === 'police') || (e.other.driver === 'player' && e.car.driver === 'police'));
        if (rammed && state.time - sim.lastRam > 4) {
          sim.lastRam = state.time;
          if (state.wanted.stars < 2 && (e.car.driver === 'player' || e.impact > 5)) reportCrime(state, 'ramPolice', e.x, e.z, true, sim.rng);
        }
        break;
      }
      case 'busted':
        if (state.player.dying > 0 || state.phase === 'result') break;
        state.phase = 'result';
        state.result = { kind: 'booked', timer: 5 };
        break;
      case 'flatlined':
        if (state.phase === 'result') break;
        state.phase = 'result';
        state.result = { kind: 'flatlined', timer: 5 };
        break;
      default:
        break;
    }
  }
  if (state.wanted.stars > 0 && state.wanted.seen) {
    panicTraffic(traffic, state.player.x, state.player.z, 45, 1);
  }
}
