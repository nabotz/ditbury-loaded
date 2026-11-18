// Ditbury Loaded: boot the renderer, build the city from the seed, put Andrei on the street and
// run the fixed-step simulation. Each system lives in its own module; this file wires them.
import * as THREE from 'three';
import { startFixedStepLoop, SIM_DT } from './core/fixed-step-loop.js';
import { createInput } from './core/input.js';
import { createGameState, CLOCK_RATE } from './core/game-state.js';
import { buildCityScene } from './world/city-scene.js';
import { createAndreiBody, syncAndreiBody } from './player/andrei.js';
import { stepOnFoot } from './player/on-foot.js';
import { playerCarControls, rideAlong } from './player/driving.js';
import { createFleet } from './vehicles/vehicles.js';
import { findCarToEnter, startEntering, stepEnterExit } from './vehicles/enter-exit.js';
import { createChaseCamera } from './render/chase-camera.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.getElementById('world-view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 4000);
const world = buildCityScene(scene, renderer, seed);
const home = world.city.landmarks.safehouse;
const state = createGameState(seed, { x: home.x, z: home.z, heading: Math.PI });
state.phase = 'play';
const input = createInput(renderer.domElement);
const cam = createChaseCamera(camera);
cam.yaw = Math.PI;
const andrei = createAndreiBody(scene);
const fleet = createFleet(scene);
for (const spot of world.city.parking) fleet.spawn(spot.type, spot.x, spot.z, spot.heading);
fleet.spawn('sports', home.x + 8, home.z - 3.7, Math.PI / 2, '#ff3b30');
fleet.spawn('sedan', home.x - 10, home.z - 3.7, Math.PI / 2, '#2e86de');

function step(dt) {
  if (state.phase !== 'play') return;
  state.time += dt;
  state.hour = (state.hour + CLOCK_RATE * dt) % 24;
  const p = state.player;
  if (p.mode === 'foot') {
    stepOnFoot(p, input, cam.yaw, world, dt);
    if (input.tapped('enterExit')) {
      const car = findCarToEnter(p, fleet);
      if (car) startEntering(state, car);
    }
  } else {
    stepEnterExit(state, input, fleet, world, dt);
  }
  if (p.mode === 'car') playerCarControls(input, p.car, dt);
  fleet.step(state, world, dt);
  if (p.mode === 'car') rideAlong(p, p.car, dt);
  input.endStep();
  state.events.length = 0;
}

let lastFrame = performance.now();
function render() {
  const now = performance.now();
  const frameDt = api.fixedFrames ? SIM_DT : Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const p = state.player;
  cam.update({ x: p.x, y: p.y, z: p.z, heading: p.heading, speed: p.speed }, p.mode === 'car', input.takeMouse(), input.held('lookBack'), world.collision, frameDt);
  syncAndreiBody(andrei, p, state.time);
  fleet.sync(state.time, p);
  world.update(state.time, state.hour, p);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// A small handle for screenshot mode and headless play-tests.
const api = {
  ready: true, shotReady: false, fixedFrames: false, state, world, input, cam, fleet,
  steps(n, everyFrame = true) {
    for (let i = 0; i < n; i++) {
      step(SIM_DT);
      if (everyFrame) render();
    }
    render();
  },
};
window.__ditbury = api;
if (params.has('test')) {
  api.fixedFrames = true;
} else {
  startFixedStepLoop({ step, render });
}
