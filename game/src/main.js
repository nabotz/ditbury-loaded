// Ditbury Loaded: boot the renderer, build the city from the seed, make the simulation and the
// parts the game shares, and start the fixed-step loop. The work lives in its own modules:
// game/simulation.js runs one step of the city, game/phases.js moves the game between the title,
// play and the pause screens, game/frame.js runs a step's aftermath and draws a frame with its HUD.
// Imports run story first, then the rules of the street (one simulation step: police, drones,
// traffic, crowds), then the phases and the frame, then what is on screen, then the art.
import * as THREE from 'three';
import './missions/mission-runner.js';
import { createSimulation } from './game/simulation.js';
import { createPhases } from './game/phases.js';
import { createFrame, NEAR_PLANE } from './game/frame.js';
import { createHud } from './ui/hud.js';
import { paintCityMap } from './ui/minimap.js';
import { createResultCard } from './ui/result-cards.js';
import { createCredits } from './ui/credits.js';
import { createChaseCamera } from './render/chase-camera.js';
import { createWeaponProps } from './render/weapon-models.js';
import { createCombatEffects } from './render/combat-effects.js';
import { createVehicleEffects } from './render/vehicle-effects.js';
import { createFrameBlend } from './render/frame-blend.js';
import { createDroneArt } from './render/drone-models.js';
import { createHelicopterArt } from './render/helicopter-model.js';
import { createSpikeStripArt } from './render/spike-strip-model.js';
import { createPostProcess } from './render/post-process.js';
import { createAndreiBody } from './player/andrei.js';
import { startFixedStepLoop, SIM_DT } from './core/fixed-step-loop.js';
import { createInput } from './core/input.js';
import { buildCarMesh, syncCarMesh, repaintCarMesh } from './vehicles/car-models.js';
import { createRadio } from './radio/radio.js';
import { createSoundEngine } from './audio/sound-engine.js';
import { createEngineSound } from './audio/engine-sound.js';
import { createSirenSounds } from './audio/sirens.js';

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
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, NEAR_PLANE.play, 4000);
// the city's meshes are set dressing, loaded after the rules of the game
const { buildCityScene } = await import('./world/city-scene.js');
const world = buildCityScene(scene, renderer, seed);
const sim = createSimulation(scene, world, seed, { build: buildCarMesh, sync: syncCarMesh, repaint: repaintCarMesh });
const cityMap = paintCityMap(world.city);

// The parts every phase and frame shares. Sound: effects, engines and sirens, and the car radio;
// browsers open audio only after the player presses something, so the first key or click does.
const g = {
  seed, renderer, scene, camera, world, sim, state: sim.state, cityMap,
  post: createPostProcess(renderer, world.sky.grade),
  input: createInput(renderer.domElement),
  cam: createChaseCamera(camera),
  art: {
    andrei: createAndreiBody(scene), weapons: createWeaponProps(scene), effects: createCombatEffects(scene), drones: createDroneArt(scene),
    helicopter: createHelicopterArt(scene), vehicleFx: createVehicleEffects(scene), spikeStrips: createSpikeStripArt(scene),
  },
  blend: createFrameBlend(),
  hud: createHud(document.getElementById('hud-root'), cityMap),
  resultCard: createResultCard(document.body),
  credits: createCredits(document.body),
  sound: createSoundEngine(), radio: createRadio(), engineSound: createEngineSound(), sirenSounds: createSirenSounds(),
  hudRoute: null, // the GPS route the HUD drew last, for the city map
};
for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => g.sound.unlock());

// A small handle for screenshot mode and headless play-tests.
const api = g.api = { ready: false, shotReady: false, fixedFrames: false, sim, state: sim.state, world, camera, renderer, scene };
const phases = createPhases(g);
const frame = createFrame(g, phases);
Object.assign(api, {
  input: g.input, cam: g.cam, hud: g.hud, radio: g.radio, sound: g.sound, engineSound: g.engineSound, sirenSounds: g.sirenSounds,
  title: phases.title, pause: phases.pause, mapUi: phases.mapUi, newGame: phases.newGame, openMap: phases.openMap, pauseGame: phases.pauseGame,
  render: frame.render, save: phases.save, settings: phases.settings, useSettings: phases.useSettings,
});
// steps with a frame drawn after each (or only the camera kept up); without a render per step the
// camera still follows, so aiming works the same
api.steps = (n, everyFrame = true) => {
  for (let i = 0; i < n; i++) {
    frame.step(SIM_DT);
    if (everyFrame) frame.render();
    else frame.updateCamera(SIM_DT);
  }
  frame.render();
};
// one simulation step and the camera, without drawing: play-tests drive many of these per frame
api.tick = () => {
  frame.step(SIM_DT);
  frame.updateCamera(SIM_DT);
};
window.__ditbury = api;

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  g.post.setSize();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

if (params.has('shot')) {
  api.fixedFrames = true;
  const { runShot } = await import('./dev/shot-mode.js');
  await runShot(api, params.get('shot'));
  api.shotReady = true;
} else if (params.has('test')) {
  api.fixedFrames = true;
  sim.state.phase = 'play';
  g.hud.show(true);
  sim.populate();
  g.cam.yaw = Math.PI;
} else {
  phases.showTitle();
  startFixedStepLoop({ step: frame.step, render: frame.render });
}
api.ready = true;
