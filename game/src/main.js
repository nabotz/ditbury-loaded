// Ditbury Loaded: boot the renderer, build the city from the seed, start the simulation and the
// fixed-step loop. Systems live in their own modules; this file only wires them together and
// moves the game between its phases (play, result card).
import * as THREE from 'three';
import { startFixedStepLoop, SIM_DT } from './core/fixed-step-loop.js';
import { createInput } from './core/input.js';
import { buildCityScene } from './world/city-scene.js';
import { createSimulation } from './game/simulation.js';
import { settleOutcome } from './game/respawn.js';
import { createAndreiBody } from './player/andrei.js';
import { createChaseCamera } from './render/chase-camera.js';
import { syncScene } from './render/scene-sync.js';
import { createHud } from './ui/hud.js';
import { buildHudView, feedForEvents } from './ui/hud-view.js';
import { paintCityMap } from './ui/minimap.js';
import { createResultCard } from './ui/result-cards.js';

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
const { state } = sim;
const input = createInput(renderer.domElement);
const cam = createChaseCamera(camera);
cam.yaw = Math.PI;
const andrei = createAndreiBody(scene);
const hudRoot = document.getElementById('hud-root');
const hud = createHud(hudRoot, paintCityMap(world.city));
const resultCard = createResultCard(document.body);
const blips = [
  { ...world.city.landmarks.safehouse, kind: 'safehouse' },
  { ...world.city.landmarks.towYard, kind: 'yard' },
];
let outcome = null;

function step(dt) {
  if (state.phase === 'play') {
    sim.step(input, cam.yaw, dt);
    feedForEvents(hud.feed, state.events, state.time);
    if (state.phase === 'result') {
      outcome = settleOutcome(sim, state.result.kind);
      resultCard.show(state.result.kind, outcome.details);
    }
  } else if (state.phase === 'result') {
    state.result.timer -= dt;
    if (state.result.timer <= 0) {
      outcome.respawn();
      resultCard.hide();
      state.phase = 'play';
    }
  }
  input.endStep();
  state.events.length = 0;
}

let lastFrame = performance.now();
const api = { ready: false, shotReady: false, fixedFrames: false, sim, state, world, input, cam, hud, camera, renderer, scene };

function render() {
  const now = performance.now();
  const frameDt = api.fixedFrames ? SIM_DT : Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const p = state.player;
  if (!api.cameraOverride) {
    cam.update({ x: p.x, y: p.y, z: p.z, heading: p.heading, speed: p.speed }, p.mode === 'car', input.takeMouse(), input.held('lookBack'), world.collision, frameDt);
  }
  syncScene(sim, andrei);
  renderer.render(scene, camera);
  hud.update(buildHudView(sim, cam, blips, api.objective));
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// A small handle for screenshot mode and headless play-tests.
api.steps = (n, everyFrame = true) => {
  for (let i = 0; i < n; i++) {
    step(SIM_DT);
    if (everyFrame) render();
  }
  render();
};
api.render = render;
window.__ditbury = api;

state.phase = 'play';
if (params.has('shot')) {
  api.fixedFrames = true;
  const { runShot } = await import('./dev/shot-mode.js');
  await runShot(api, params.get('shot'));
  api.shotReady = true;
} else if (params.has('test')) {
  api.fixedFrames = true;
  sim.populate();
} else {
  sim.populate();
  startFixedStepLoop({ step, render });
}
api.ready = true;
