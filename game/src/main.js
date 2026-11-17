// Boot (P2): build Ditbury from the seed and fly the camera over it.
import * as THREE from 'three';
import { startFixedStepLoop, SIM_DT } from './core/fixed-step-loop.js';
import { buildCityScene } from './world/city-scene.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1);
const hour = Number(params.get('hour') ?? 17.4);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.getElementById('world-view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 4000);
const world = buildCityScene(scene, renderer, seed);
world.sky.fogScale = Number(params.get('fog') ?? 2.5);

let simTime = 0;
function step(dt) { simTime += dt; }
const view = {
  x: Number(params.get('cx') ?? 0), y: Number(params.get('cy') ?? 0), z: Number(params.get('cz') ?? 0),
  yaw: Number(params.get('yaw') ?? 0.6), pitch: Number(params.get('pitch') ?? 0.55), dist: Number(params.get('dist') ?? 900),
};
function render() {
  const yaw = view.yaw + simTime * 0.02;
  camera.position.set(view.x + Math.sin(yaw) * Math.cos(view.pitch) * view.dist, view.y + Math.sin(view.pitch) * view.dist,
    view.z + Math.cos(yaw) * Math.cos(view.pitch) * view.dist);
  camera.lookAt(view.x, view.y, view.z);
  world.update(simTime, hour, { x: view.x, z: view.z });
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

const api = { ready: true, shotReady: false, world, steps: (n) => { for (let i = 0; i < n; i++) step(SIM_DT); render(); } };
window.__ditbury = api;
if (params.has('shot')) {
  api.steps(1);
  api.steps(1);
  api.shotReady = true;
} else {
  startFixedStepLoop({ step, render });
}
