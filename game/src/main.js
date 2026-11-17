// Boot: renderer, a test scene and the fixed-step loop (P1 skeleton).
import * as THREE from 'three';
import { startFixedStepLoop, SIM_DT } from './core/fixed-step-loop.js';
import { createRng } from './core/seeded-rng.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.getElementById('world-view').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3b27a');
scene.fog = new THREE.Fog('#f3b27a', 60, 260);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(30, 22, 40);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight('#bfe3ff', '#7a5a3a', 0.9));
const sun = new THREE.DirectionalLight('#ffd2a0', 2.6);
sun.position.set(-60, 40, -30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, far: 300 });
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#6f7d58' }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const rng = createRng(seed);
const towers = [];
for (let i = 0; i < 24; i++) {
  const h = rng.range(4, 30);
  const box = new THREE.Mesh(new THREE.BoxGeometry(rng.range(4, 10), h, rng.range(4, 10)),
    new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(rng.next(), 0.5, 0.65) }));
  box.position.set(rng.range(-60, 60), h / 2, rng.range(-60, 60));
  box.castShadow = box.receiveShadow = true;
  scene.add(box);
  towers.push(box);
}

let simTime = 0;
function step(dt) { simTime += dt; }
function render() {
  camera.position.set(Math.sin(simTime * 0.1) * 70, 30, Math.cos(simTime * 0.1) * 70);
  camera.lookAt(0, 4, 0);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

const api = { ready: true, shotReady: false, steps: (n) => { for (let i = 0; i < n; i++) step(SIM_DT); render(); } };
window.__ditbury = api;
if (params.has('shot')) {
  api.steps(60 * (1 + seed));
  api.shotReady = true;
} else {
  startFixedStepLoop({ step, render });
}
