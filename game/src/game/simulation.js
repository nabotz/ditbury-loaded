// One simulation step of Ditbury, systems in a fixed order: Andrei (on foot, getting in, or at
// the wheel), traffic drivers, every car's physics, the crowd, then reactions to what happened
// this step (crashes scare people, carjackings finish). Rendering reads the state afterwards.
import { createGameState, CLOCK_RATE } from '../core/game-state.js';
import { createRng } from '../core/seeded-rng.js';
import { stepOnFoot } from '../player/on-foot.js';
import { playerCarControls, rideAlong } from '../player/driving.js';
import { createFleet } from '../vehicles/vehicles.js';
import { findCarToEnter, startEntering, stepEnterExit } from '../vehicles/enter-exit.js';
import { canCarjack, startCarjack, finishCarjack } from '../vehicles/carjack.js';
import { createTraffic, stepTraffic, spawnTrafficCar, panicTraffic, TRAFFIC } from '../ai/traffic.js';
import { createCrowd, stepCrowd, spawnPedestrian, scarePeople, CROWD } from '../ai/pedestrians.js';

export function createSimulation(scene, world, seed) {
  const home = world.city.landmarks.safehouse;
  const state = createGameState(seed, { x: home.x, z: home.z, heading: Math.PI });
  const fleet = createFleet(scene);
  for (const spot of world.city.parking) fleet.spawn(spot.type, spot.x, spot.z, spot.heading).persistent = true;
  const traffic = createTraffic(createRng(seed * 13 + 5));
  const crowd = createCrowd(scene, createRng(seed * 17 + 3));
  const sim = { state, world, fleet, traffic, crowd };
  sim.populate = (minCar = 18, minPed = 6) => {
    for (let i = traffic.drivers.length; i < TRAFFIC.count; i++) spawnTrafficCar(traffic, fleet, state.player, minCar);
    for (let i = crowd.peds.length; i < CROWD.count; i++) spawnPedestrian(crowd, state.player, minPed);
  };
  sim.step = (input, cameraYaw, dt) => stepSimulation(sim, input, cameraYaw, dt);
  return sim;
}

export function stepSimulation(sim, input, cameraYaw, dt) {
  const { state, world, fleet, traffic, crowd } = sim;
  state.time += dt;
  state.hour = (state.hour + CLOCK_RATE * dt) % 24;
  const p = state.player;

  if (p.mode === 'foot') {
    stepOnFoot(p, input, cameraYaw, world, dt);
    if (input.tapped('enterExit')) {
      const car = findCarToEnter(p, fleet);
      if (car && canCarjack(car)) startCarjack(state, car);
      else if (car && !car.driver) startEntering(state, car);
    }
  } else {
    stepEnterExit(state, input, fleet, world, dt);
  }
  stepTraffic(traffic, state, world, fleet, crowd.peds, dt);
  if (p.mode === 'car') playerCarControls(input, p.car, dt);
  fleet.step(state, world, dt);
  if (p.mode === 'car') rideAlong(p, p.car, dt);
  stepCrowd(crowd, state, world, fleet, dt);

  for (const e of state.events) {
    if (e.type === 'enterCar' && e.jacked) finishCarjack(state, e.car, crowd);
    if (e.type === 'crash' && e.impact > 6) {
      scarePeople(crowd, e.x, e.z, 16 + e.impact, 6);
      panicTraffic(traffic, e.x, e.z, 30, 4);
    }
  }
}
