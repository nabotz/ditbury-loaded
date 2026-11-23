// One simulation step of Ditbury, systems in a fixed order: Andrei (on foot, getting in, at the
// wheel or in the back of a robotaxi) and his fists or gun, traffic drivers and Glide robotaxis,
// the police with their roadblocks and gunfire, DitburyOS drones and the DPD helicopter Air One,
// MADDOX SECURE (when a job has posted them), SprayDay's paint booth, every car's
// physics, the roadblocks' spike strips, hot plates, the crowd, hit reactions, pick-ups, the
// wanted level, the consequences of what happened this step (crimes reported, people scared,
// officers and drones down, a PIT that spins him out, arrests, FLATLINED), his driving combos, and
// last the story: the job in progress, its dialogue and Andrei's phone.
import { createWanted, stepWanted } from '../systems/wanted.js';
import { reportCrime } from '../systems/crimes.js';
import { createDrones, stepDrones, downDrone, dismissDrones } from '../ai/drones.js';
import { landPit, stepSpikeStrips } from '../ai/police-tactics.js';
import { createPolice, stepPolice, policeWitness, dismissPolice } from '../ai/police.js';
import { createHelicopter, stepHelicopter, downHelicopter, dismissHelicopter } from '../ai/helicopter.js';
import { createRoadblocks, stepRoadblocks, isRoadblockUnit, dismissRoadblocks } from '../ai/roadblocks.js';
import { createRobotaxis, stepRobotaxis } from '../ai/robotaxis.js';
import {
  createSecurity, stepSecurity, postGuards, placeMaddox, alertSecurity, dismissSecurity, guardsUp, maddoxOf, maddoxGone,
} from '../ai/private-security.js';
import { lapsAround } from '../ai/route-planner.js';
import { createRespray, stepRespray } from '../systems/respray.js';
import { markHot, stepHotCars } from '../systems/hot-cars.js';
import { canCarjack, startCarjack, pullDriverOut, finishCarjack } from '../vehicles/carjack.js';
import { stepPlayerCombat } from '../combat/player-combat.js';
import { stepPoliceGunfire } from '../combat/police-gunfire.js';
import { stepReactions } from '../combat/hit-reactions.js';
import { createTargets } from '../combat/targets.js';
import { createPickups, stepPickups, dropRounds } from '../combat/weapon-pickups.js';
import { createTraffic, stepTraffic, spawnTrafficCar, panicTraffic, attachDriver, TRAFFIC } from '../ai/traffic.js';
import { createCrowd, stepCrowd, spawnPedestrian, scarePeople, addPersonAt, removePerson, CROWD } from '../ai/pedestrians.js';
import { createFleet } from '../vehicles/vehicles.js';
import { CAR_CATALOG } from '../vehicles/car-catalog.js';
import { COAST_Z } from '../world/road-network.js';
import { DOCK } from '../world/ground.js';
import { findCarToEnter, startEntering, stepEnterExit, exitCar } from '../vehicles/enter-exit.js';
import { stepOnFoot } from '../player/on-foot.js';
import { playerCarControls, rideAlong } from '../player/driving.js';
import { stepStory, storyView } from '../missions/mission-runner.js';
import { stepDialogue, say } from '../story/dialogue.js';
import { stepPhone } from '../story/phone.js';
import { stepFavours } from '../story/phone-favours.js';
import { createActivities, stepActivities } from '../activities/index.js';
import { TAXI_RANKS } from '../activities/human-taxi.js';
import { stepProgression } from '../systems/progression.js';
import { stepDrivingCombos } from '../systems/driving-combos.js';
import { stepHeatMemory } from '../systems/heat-memory.js';
import { createCityEvents, stepCityEvents } from '../systems/city-events.js';
import { createGameState, CLOCK_RATE, emit } from '../core/game-state.js';
import { createRng } from '../core/seeded-rng.js';

const PARKED_BIKES = [[64, COAST_Z + 4, Math.PI / 2], [252, COAST_Z + 4, -Math.PI / 2], [326, COAST_Z + 4, Math.PI / 2], [-36, DOCK.z1 - 5, 0]];

export function createSimulation(scene, world, seed, carMeshes) {
  const home = world.city.landmarks.safehouse;
  const state = createGameState(seed, { x: home.x, z: home.z, heading: Math.PI });
  state.wanted = createWanted();
  const fleet = createFleet(scene, carMeshes);
  for (const spot of world.city.parking) fleet.spawn(spot.type, spot.x, spot.z, spot.heading).persistent = true;
  // speedboats at their berths, and Zipline bikes on their stands by the boardwalk and the quay
  world.city.marina.berths.forEach((b, i) => {
    fleet.spawn('speedboat', b.x, b.z, b.heading, CAR_CATALOG.speedboat.paints[i % 6]).persistent = true;
  });
  PARKED_BIKES.forEach(([x, z, heading], i) => { fleet.spawn('bike', x, z, heading, CAR_CATALOG.bike.paints[i * 2 % 7]).persistent = true; });
  // DitCabs waiting at their ranks, keys in: Human Taxi's cabs (Charles squared it with DitCab,
  // so taking one is not a theft)
  for (const r of TAXI_RANKS) Object.assign(fleet.spawn('taxi', r.x, r.z, r.heading), { persistent: true, owned: true });
  const traffic = createTraffic(createRng(seed * 13 + 5));
  const crowd = createCrowd(scene, createRng(seed * 17 + 3));
  const police = createPolice(scene, createRng(seed * 23 + 11));
  const sim = { state, world, fleet, traffic, crowd, police, rng: createRng(seed * 29 + 7), lastRam: -9 };
  sim.drones = createDrones(createRng(seed * 31 + 19));
  sim.helicopter = createHelicopter(createRng(seed * 41 + 29));
  sim.roadblocks = createRoadblocks(createRng(seed * 43 + 31));
  sim.robotaxis = createRobotaxis(createRng(seed * 37 + 23));
  sim.respray = createRespray(world.city.landmarks.sprayShops);
  sim.security = createSecurity(scene, createRng(seed * 47 + 37));
  sim.shootables = createTargets(state, crowd, police, sim.drones, sim.helicopter, sim.security);
  sim.pickups = createPickups(world.city.landmarks);
  sim.activities = createActivities(sim, seed);
  sim.cityEvents = createCityEvents(createRng(seed * 53 + 41));
  // what the story may do to the world: put people in it, take them out, get Andrei out of a car
  sim.addPerson = (x, z, heading, mode, look) => addPersonAt(crowd, x, z, heading, mode, look);
  sim.removePerson = (ped) => removePerson(crowd, ped);
  sim.leaveCar = () => { if (state.player.mode === 'car') exitCar(state, world); };
  // MADDOX SECURE on a job's orders: guards posted (facing `face`, falling back to `rally`),
  // Preston placed, the squad raised or sent home, and counted
  sim.postGuards = (posts, face, rally) => postGuards(sim.security, posts, face, rally);
  sim.placeMaddox = (where) => placeMaddox(sim.security, where);
  sim.alertSecurity = (reason) => alertSecurity(sim, reason);
  sim.dismissSecurity = () => dismissSecurity(sim.security);
  sim.guardsUp = () => guardsUp(sim.security);
  sim.maddox = () => maddoxOf(sim.security);
  sim.maddoxGone = () => maddoxGone(sim.security);
  // a story car driven round and round a block by a traffic driver (the Ghost's test laps)
  sim.driveLaps = (car, spot, block) => {
    attachDriver(car, spot, traffic.rng);
    car.ai.chooseExit = lapsAround(block.i, block.j);
  };
  // every DitburyOS drone in the air drops at once (the kill switch)
  sim.groundDrones = () => { for (const d of sim.drones.list) if (d.mode !== 'falling') downDrone(d); };
  // the whole response sent home at once: cruisers, officers, roadblocks, drones and Air One
  sim.standDown = () => {
    dismissPolice(police, fleet);
    dismissRoadblocks(sim.roadblocks);
    dismissDrones(sim.drones);
    dismissHelicopter(sim.helicopter);
  };
  // where a hailed robotaxi drives Andrei: the job's marker, or home
  sim.rideDestination = () => {
    const story = storyView(sim);
    if (story.marker) return { x: story.marker.x, z: story.marker.z, name: story.job ?? story.blip?.label ?? 'the next job' };
    return { x: home.x, z: home.z, name: "Andrei's flat" };
  };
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
  stepFavours(sim, input); // with the phone up, 1-3 call in one of Charles's favours
  stepPlayerCombat(sim, input, aimRay, dt);
  stepTraffic(traffic, state, world, fleet, crowd.peds, dt);
  stepRobotaxis(sim, input, dt);
  stepRoadblocks(sim, dt);
  const copsSee = stepPolice(police, state, world, fleet, dt);
  const dronesSee = stepDrones(sim, dt);
  const heliSees = stepHelicopter(sim, dt);
  stepPoliceGunfire(sim, dt);
  stepSecurity(sim, dt);
  if (p.mode === 'car') {
    if (p.dying > 0) Object.assign(p.car.controls, { throttle: 0, brake: 1, steer: 0 });
    else playerCarControls(input, p.car, dt);
  }
  stepRespray(sim, dt);
  stepActivities(sim, input, dt); // after the player's controls: a race grid holds his car
  stepCityEvents(sim, dt); // a pile-up, a $DITCOIN crowd, street racers: the city's own drama
  fleet.step(state, world, dt);
  stepSpikeStrips(sim); // a roadblock's stinger under his wheels
  if (p.mode === 'car') rideAlong(p, p.car, dt);
  stepHotCars(sim);
  stepCrowd(crowd, state, world, fleet, dt);
  stepReactions(sim, dt);
  stepPickups(sim.pickups, state, dt);
  stepWanted(state, copsSee || dronesSee || heliSees, dt);
  handleConsequences(sim);
  stepHeatMemory(sim); // the DPD's WANTED notice for his car, up at three stars, down at a respray
  stepDrivingCombos(sim, dt);
  stepStory(sim, input, dt);
  stepProgression(state);
  stepDialogue(state.dialogue, dt);
  stepPhone(state.phone, input, state.time);
}

// Is anyone (a bystander or the DPD) close enough to hear a shot at (x, z)?
function heardBy(sim, x, z, radius) {
  return bystanders(sim, x, z, radius, null) || policeWitness(sim.police, sim.world, x, z);
}

// Someone on their feet near (x, z), other than the victim, who could phone it in (nobody can
// while MADDOX SECURE's jammer is on).
const UPRIGHT = new Set(['walk', 'idle', 'flee']);
function bystanders(sim, x, z, radius, victim) {
  if (sim.security.jammer) return false;
  for (const ped of sim.crowd.peds) {
    if (ped !== victim && UPRIGHT.has(ped.mode) && Math.abs(ped.x - x) < radius && Math.abs(ped.z - z) < radius) return true;
  }
  return false;
}

const HIT_AND_RUN_SPEED = 5; // m/s: a nudge at walking pace knocks someone over, but is no crime

function handleConsequences(sim) {
  const { state, world, traffic, crowd, police } = sim;
  const witness = (x, z) => policeWitness(police, world, x, z);
  for (const e of state.events) {
    switch (e.type) {
      case 'enterCar':
        if (e.jacked) finishCarjack(state, e.car, crowd);
        if (e.car.type === 'police') reportCrime(state, 'stealPoliceCar', e.car.x, e.car.z, true, sim.rng);
        if (markHot(e.car, state.time, e.jacked) && !e.jacked) state.stats.carsStolen++; // carjacks count in carjack.js
        break;
      case 'driverPulled':
        pullDriverOut(state, e.car, crowd);
        break;
      case 'hijack':
        reportCrime(state, 'hijackRobotaxi', e.x, e.z, true, sim.rng);
        break;
      case 'droneSpeech':
        say(state.dialogue, [['DITBURYOS', e.text]]);
        break;
      case 'heliSpeech':
        say(state.dialogue, [['AIR ONE', e.text]]);
        break;
      case 'heliCrash':
        scarePeople(crowd, e.x, e.z, 60, 10);
        panicTraffic(traffic, e.x, e.z, 60, 8);
        break;
      case 'carjack':
        e.report = reportCrime(state, 'carjack', e.x, e.z, witness(e.x, e.z), sim.rng, bystanders(sim, e.x, e.z, 30, e.victim));
        break;
      case 'pedHit':
        if (e.byPlayer && e.speed > HIT_AND_RUN_SPEED) e.report = reportCrime(state, 'hitPedestrian', e.x, e.z, witness(e.x, e.z), sim.rng, bystanders(sim, e.x, e.z, 30, e.ped));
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
        if (e.kind === 'ped') e.report = reportCrime(state, e.how === 'punch' ? 'assault' : 'shootCivilian', e.x, e.z, witness(e.x, e.z), sim.rng, (e.how !== 'punch' && !sim.security.jammer) || bystanders(sim, e.x, e.z, 30, e.who));
        else if (e.kind === 'officer') reportCrime(state, e.how === 'punch' ? 'hitOfficer' : e.killed ? 'downOfficer' : 'shootOfficer', e.x, e.z, true, sim.rng);
        if (e.killed && e.kind === 'officer') state.stats.officersDowned++;
        if (e.killed && e.kind === 'guard') state.stats.guardsDowned = (state.stats.guardsDowned ?? 0) + 1;
        if (e.killed && e.kind === 'ped') state.stats.peopleKnocked++;
        if (e.killed && e.kind === 'drone') {
          downDrone(e.who);
          state.stats.dronesDowned = (state.stats.dronesDowned ?? 0) + 1;
          reportCrime(state, 'downDrone', e.x, e.z, true, sim.rng);
          emit(state, 'droneDown', { x: e.x, z: e.z });
        }
        if (e.killed && e.kind === 'heli') {
          downHelicopter(e.who);
          state.stats.helicoptersDowned = (state.stats.helicoptersDowned ?? 0) + 1;
          reportCrime(state, 'downHelicopter', e.x, e.z, true, sim.rng);
          emit(state, 'heliDown', { x: e.x, z: e.z });
        }
        break;
      case 'officerDown':
        dropRounds(sim.pickups, e.x + 0.7, e.z + 0.3, 'pistol', 12);
        break;
      case 'guardDown':
        dropRounds(sim.pickups, e.x + 0.7, e.z + 0.3, 'smg', 30);
        break;
      case 'crash': {
        if (e.impact > 6) {
          scarePeople(crowd, e.x, e.z, 16 + e.impact, 6);
          panicTraffic(traffic, e.x, e.z, 30, 4);
        }
        const rammed = e.other && ((e.car.driver === 'player' && e.other.driver === 'police') || (e.other.driver === 'player' && e.car.driver === 'police'));
        // a cruiser lining up a PIT clips his rear quarter: the car spins out
        if (rammed) landPit(police, state, e.car.driver === 'police' ? e.car : e.other, e.car.driver === 'player' ? e.car : e.other);
        if (rammed && state.time - sim.lastRam > 4) {
          sim.lastRam = state.time;
          if (state.wanted.stars < 2 && (e.car.driver === 'player' || e.impact > 5)) reportCrime(state, 'ramPolice', e.x, e.z, true, sim.rng);
          if (isRoadblockUnit(e.car) || isRoadblockUnit(e.other)) {
            reportCrime(state, 'crashRoadblock', e.x, e.z, true, sim.rng);
            emit(state, 'roadblockSmashed', { x: e.x, z: e.z });
          }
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
