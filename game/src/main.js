// Ditbury Loaded: boot the renderer, build the city from the seed, start the simulation and the
// fixed-step loop. Systems live in their own modules; this file only wires them together.
import * as THREE from 'three';
import { startFixedStepLoop, SIM_DT } from './core/fixed-step-loop.js';
import { createInput } from './core/input.js';
import { buildCityScene } from './world/city-scene.js';
import { createSimulation } from './game/simulation.js';
import { createAndreiBody, syncAndreiBody } from './player/andrei.js';
import { syncCrowd } from './ai/pedestrians.js';
import { createChaseCamera } from './render/chase-camera.js';
import { createHud } from './ui/hud.js';
import { paintCityMap } from './ui/minimap.js';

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
const sim = createSimulation(scene, world, seed);
const { state, fleet, crowd } = sim;
state.phase = 'play';
sim.populate();
const input = createInput(renderer.domElement);
const cam = createChaseCamera(camera);
cam.yaw = Math.PI;
const andrei = createAndreiBody(scene);
const cityMap = paintCityMap(world.city);
const hud = createHud(document.getElementById('hud-root'), cityMap);
const landmarkBlips = [
  { ...world.city.landmarks.safehouse, kind: 'safehouse' },
  { ...world.city.landmarks.towYard, kind: 'yard' },
];

// What the feed says about this step's events.
function reportEvents(events) {
  for (const e of events) {
    if (e.type === 'carjack') hud.feed.push('CARJACKED', e.car.spec.name, 'crime', state.time);
    else if (e.type === 'enterCar' && !e.jacked) hud.feed.push('NEW RIDE', e.car.spec.name, 'info', state.time);
    else if (e.type === 'pedHit' && e.byPlayer) hud.feed.push('PEDESTRIAN DOWN', 'They will live. Their phone will not.', 'crime', state.time);
  }
}

function freeRoamObjective(p) {
  if (p.mode === 'car') return { title: 'FREE ROAM', text: 'Cruise Ditbury. F to get out, Space to slide.' };
  return { title: 'FREE ROAM', text: 'Find a ride: walk up to any car and press F.' };
}

function step(dt) {
  if (state.phase !== 'play') return;
  sim.step(input, cam.yaw, dt);
  reportEvents(state.events);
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
  syncCrowd(crowd, state.time, p);
  world.update(state.time, state.hour, p);
  renderer.render(scene, camera);
  hud.update({
    state,
    wanted: { stars: 0, response: '', flashing: false },
    objective: freeRoamObjective(p),
    radar: { x: p.x, z: p.z, yaw: cam.yaw, heading: p.heading, police: [], search: null, blips: landmarkBlips, time: state.time },
  });
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// A small handle for screenshot mode and headless play-tests.
const api = {
  ready: true, shotReady: false, fixedFrames: false, sim, state, world, input, cam, fleet, hud,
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
