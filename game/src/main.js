// Ditbury Loaded: boot the renderer, build the city from the seed, start the simulation and the
// fixed-step loop. Systems live in their own modules; this file wires them together and moves
// the game between its phases: title, play, paused (menu, map, settings) and result cards.
// Imports run story first, then the rules of the street (one simulation step: police, drones,
// traffic, crowds), then the side activities, then what is on screen, then the art.
import * as THREE from 'three';
import { storyView, endStory, storyLooks } from './missions/mission-runner.js';
import { nextMission } from './missions/index.js';
import { createSimulation } from './game/simulation.js';
import { activityView, stopActivities } from './activities/index.js';
import { STREET_RACES, startRing } from './activities/street-races.js';
import { repView } from './systems/progression.js';
import { completionView } from './systems/completion.js';
import { createHud } from './ui/hud.js';
import { buildHudView } from './ui/hud-view.js';
import { paintCityMap } from './ui/minimap.js';
import { clearWanted } from './systems/wanted.js';
import { settleOutcome } from './game/respawn.js';
import { createResultCard } from './ui/result-cards.js';
import { createTitleScreen } from './ui/title-screen.js';
import { createPauseMenu } from './ui/pause-menu.js';
import { createSettingsPanel } from './ui/settings.js';
import { createCityMap } from './ui/city-map.js';
import { saveGame, loadGame, describeSave, readSaveCard, stepSaving, loadSettings, storeSettings } from './systems/save.js';
import { districtAt } from './world/districts.js';
import { createChaseCamera, CAMERA_TUNING } from './render/chase-camera.js';
import { flyoverCamera } from './render/flyover-camera.js';
import { createMarkers } from './render/markers.js';
import { syncScene } from './render/scene-sync.js';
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
import { createGameState } from './core/game-state.js';
import { buildCarMesh, syncCarMesh, repaintCarMesh, setCarLightsGlow } from './vehicles/car-models.js';
import { feedForEvents } from './ui/feed-lines.js';
import { interactionHint } from './ui/interaction-hint.js';
import { createCredits } from './ui/credits.js';
import { creditsDue, closeCredits } from './story/ending.js';
import { talking } from './story/dialogue.js';
import { createRadio, updateRadio, radioView, tuneNext } from './radio/radio.js';
import { createSoundEngine } from './audio/sound-engine.js';
import { playEventSounds, phoneSounds } from './audio/sfx.js';
import { createEngineSound, updateEngineSound } from './audio/engine-sound.js';
import { createSirenSounds, updateSirenSounds } from './audio/sirens.js';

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
// The near plane sets the depth precision: 0.4 m in play, so the camera can press in behind
// Andrei against a wall, but 5 m on the high title fly-over, where the thin layers of road, kerb,
// lawn and pool 500 m away flickered through each other at 0.3 m.
const NEAR_PLANE = { title: 5, play: 0.4 };
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, NEAR_PLANE.play, 4000);
function setNearPlane(near) {
  if (camera.near === near) return;
  camera.near = near;
  camera.updateProjectionMatrix();
}
// the city's meshes are set dressing, loaded after the rules of the game
const { buildCityScene } = await import('./world/city-scene.js');
const world = buildCityScene(scene, renderer, seed);
const post = createPostProcess(renderer, world.sky.grade);
const sim =createSimulation(scene, world, seed, { build: buildCarMesh, sync: syncCarMesh, repaint: repaintCarMesh });
const { state } = sim;
const input = createInput(renderer.domElement);
const cam = createChaseCamera(camera);
const art = {
  andrei: createAndreiBody(scene), weapons: createWeaponProps(scene), effects: createCombatEffects(scene), drones: createDroneArt(scene),
  helicopter: createHelicopterArt(scene), vehicleFx: createVehicleEffects(scene), spikeStrips: createSpikeStripArt(scene),
};
const blend = createFrameBlend();
const cityMap = paintCityMap(world.city);
const hud = createHud(document.getElementById('hud-root'), cityMap);
const resultCard = createResultCard(document.body);
const credits = createCredits(document.body);
const { safehouse, towYard, hyperflop } = world.city.landmarks;
const fixedBlips = [
  { ...safehouse, kind: 'safehouse' }, { ...towYard, kind: 'yard' },
  ...world.city.landmarks.sprayShops.map((s) => ({ x: s.x, z: s.z, kind: 'spray' })),
  // speedboats to take: one marker per mooring (the pier, the quay), and Preston's yacht
  ...['pier', 'quay'].map((where) => world.city.marina.berths.find((b) => b.where === where)).map((b) => ({ x: b.x, z: b.z, kind: 'boat', label: 'Speedboats' })),
  { x: world.city.marina.yacht.x, z: world.city.marina.yacht.z, kind: 'yacht', label: 'GOLDEN PARACHUTE' },
];
const blips = [];
// the radar's blips this frame: the fixed places, the side activities' places, every pick-up
// still lying there, and the story's '!' (next job) or '★' (the current objective), drawn last
// so it sits on top
function refreshBlips(story, activity) {
  blips.length = 0;
  blips.push(...fixedBlips);
  if (activity) blips.push(...activity.blips);
  for (const it of sim.pickups.items) if (!it.taken) blips.push({ x: it.x, z: it.z, kind: 'pickup' });
  const towed = state.favours?.dropped?.car;
  if (towed) blips.push({ x: towed.x, z: towed.z, kind: 'tow', label: "CHARLES'S CAR" });
  if (story.extraBlips) blips.push(...story.extraBlips);
  if (story.blip) blips.push(story.blip);
}
const markers = createMarkers(scene);
markers.add(safehouse.x, 0.18, safehouse.z, '#3ddc84');
// purple rings on each street race's grid, orange at Rick's hatch and Charles's workshop door
const raceMarkers = STREET_RACES.map((race) => {
  const r = startRing(race);
  const m = markers.add(r.x, 0.05, r.z, '#b45cff');
  m.group.scale.set(2.2, 0.7, 2.2);
  return m;
});
markers.add(world.city.landmarks.gunShop.door.x, 0.05, world.city.landmarks.gunShop.door.z, '#ff7a3d');
markers.add(towYard.garage.x, 0.05, towYard.garage.z, '#ff7a3d').group.scale.set(2.4, 1, 2.4);
const jobMarker = markers.add(0, 0.18, 0, '#ffe14d');
const activityMarker = markers.add(0, 0.18, 0, '#7dffb2');
let outcome = null;

// The yellow ring and light column on the street: the next job's start, or where to go now. A
// side activity under way has its own green one (a fare's kerb, a race's next checkpoint).
function placeJobMarker(story, activity) {
  const m = story.marker;
  jobMarker.group.visible = !!m && state.phase !== 'title';
  if (m) jobMarker.group.position.set(m.x, 0.23, m.z);
  const a = !story.job && activity.marker;
  activityMarker.group.visible = !!a && state.phase !== 'title';
  for (const rm of raceMarkers) rm.group.visible = !sim.activities.races.race && !story.job;
  if (a) {
    activityMarker.group.position.set(a.x, 0.23, a.z);
    activityMarker.group.scale.set(activity.markerSize, Math.min(2, activity.markerSize), activity.markerSize);
  }
}

// Sound: effects, engines and sirens synthesised live, and the car radio. Browsers open audio
// only after the player presses something, so the first key or click unlocks it.
const sound = createSoundEngine();
const radio = createRadio();
const engineSound = createEngineSound();
const sirenSounds = createSirenSounds();
const phoneMemo = {};
for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => sound.unlock());

const settings = loadSettings();
function applySettings(s) {
  cam.sensitivity = 0.0026 * s.sensitivity;
  cam.invertY = s.invertY;
  CAMERA_TUNING.fovBase = s.fov;
  sound.setVolume(s.volume);
}
applySettings(settings);
const settingsUi = createSettingsPanel(document.body, settings, (s) => { applySettings(s); storeSettings(s); });
const mapUi = createCityMap(document.body, cityMap, world.city);
let hudRoute = null; // the GPS route the HUD drew last, for the city map
const title = createTitleScreen(document.body, { onNew: newGame, onContinue: continueGame, onSettings: () => settingsUi.open() });
const pause = createPauseMenu(document.body, { onResume: resume, onMap: openMap, onSettings: () => settingsUi.open(), onQuit: quitToTitle });

// ---- phases ----
function showTitle() {
  state.phase = 'title';
  // the fly-over circles Downtown, so the city comes alive around HYPERFLOP Tower
  Object.assign(state.player, { x: hyperflop.x - 34, z: hyperflop.z - 39, mode: 'foot', car: null });
  sim.populate(10, 4);
  hud.show(false);
  title.show(readSaveCard());
}

function startPlaying() {
  title.hide();
  hud.show(true);
  state.phase = 'play';
  cam.ready = false;
  cam.yaw = state.player.heading;
  if (!api.fixedFrames) renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
}

function resetRun() {
  const fresh = createGameState(seed, { x: safehouse.x, z: safehouse.z, heading: Math.PI });
  if (state.player.mode === 'car') state.player.car.driver = null;
  clearWanted(state, false);
  sim.standDown();
  sim.robotaxis.ride = null;
  Object.assign(state.player, fresh.player);
  state.money = fresh.money;
  state.atSafehouse = true; // starting on the doorstep is not a reason to save
  Object.assign(state.stats, fresh.stats);
  endStory(sim);
  stopActivities(sim);
  state.progress = fresh.progress;
  state.combo = fresh.combo;
  state.favours = null; // Charles's favours start fresh (story/phone-favours.js)
  state.story = fresh.story;
  state.dialogue = fresh.dialogue;
  state.phone = fresh.phone;
}

function newGame() {
  resetRun();
  startPlaying();
  hud.feed.push('DITBURY', 'Andrei is out of a job and out of patience.', 'info', state.time);
}

function continueGame() {
  resetRun();
  if (!loadGame(state)) return newGame();
  startPlaying();
  hud.feed.push('WELCOME BACK', describeSave() ?? '', 'good', state.time);
}

function pauseGame() {
  if (state.phase !== 'play') return;
  state.phase = 'paused';
  hud.show(false); // the STATS page has the screen to itself
  pause.show(state, describeSave() ?? 'Not saved yet. Walk into the green ring at Andrei\'s flat to save.', repView(state), completionView(state, sim.activities.posters.list.length));
  document.exitPointerLock?.();
}

function resume() {
  pause.hide();
  mapUi.close();
  startPlaying();
}

// The city map: the plan with every job, activity and unit, the GPS route the HUD is following,
// and how much of the city is done.
function openMap() {
  if (state.phase === 'play') state.phase = 'paused';
  pause.hide();
  const police = sim.police.units.map((c) => ({ x: c.x, z: c.z }));
  const story = storyView(sim);
  refreshBlips(story, activityView(sim));
  const posterList = sim.activities.posters.list;
  mapUi.open({
    player: state.player, police, search: state.wanted.search, blips, route: hudRoute,
    done: state.story.done, active: state.story.active?.id ?? null, next: nextMission(state.story)?.id ?? null,
    completion: completionView(state, posterList.length),
    posters: posterList.map((p) => ({ x: p.x, z: p.z, district: p.district, torn: state.progress.posters.includes(p.id) })),
  });
  document.exitPointerLock?.();
}

function quitToTitle() {
  pause.hide();
  mapUi.close();
  resetRun();
  showTitle();
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (settingsUi.visible) return;
    if (mapUi.visible) resume();
    else if (state.phase === 'play') pauseGame();
    else if (state.phase === 'paused') resume();
  } else if (e.code === 'KeyM') {
    if (mapUi.visible) resume();
    else if (state.phase === 'play') openMap();
  } else if (e.code === 'Enter' && state.phase === 'title') {
    if (describeSave()) continueGame(); else newGame();
  } else if (e.code === 'Enter' && creditsDue(state)) {
    closeCredits(state); // the end: free roam goes on
  }
});
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && state.phase === 'play' && !api.fixedFrames) pauseGame();
});

// What a save notes for the title's SAVE FILE card: the share of the city done, the district, the
// next job.
function saveCard() {
  const next = nextMission(state.story);
  return {
    percent: completionView(state, sim.activities.posters.list.length).percent,
    district: districtAt(state.player.x, state.player.z).name,
    next: next ? `${next.number}/8 · ${next.title}` : null,
  };
}

function onSaved(kind) {
  if (kind === 'auto') hud.feed.push('AUTOSAVED', 'Progress saved.', 'good', state.time);
  else if (kind === 'safehouse') hud.feed.push("SAVED AT ANDREI'S FLAT", '14 Calle Mango. The parrots approve.', 'good', state.time);
  else hud.feed.push('TOO HOT TO SAVE', 'Lose the stars before you lead the DPD home.', 'crime', state.time);
}

function step(dt) {
  if (state.phase === 'play' || state.phase === 'title') {
    if (state.phase === 'title') input.script = {};
    blend.remember(sim);
    sim.step(input, cam.yaw, dt, cam.ray);
    if (state.phase === 'title') input.script = null;
    if (state.phase === 'play') {
      feedForEvents(hud.feed, state.events, state.time);
      playEventSounds(sound, state.events, state.player);
      art.vehicleFx.onEvents(state.events);
      cam.shakeForEvents(state.events, state.player);
      stepSaving(state, safehouse, dt, onSaved, saveCard);
      // in a vehicle, Q (the next-weapon key on foot) turns the radio dial
      const seated = state.player.mode === 'car' || state.player.mode === 'passenger';
      if (seated && input.tapped('nextWeapon')) tuneNext(radio);
    }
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
const api = { ready: false, shotReady: false, fixedFrames: false, sim, state, world, input, cam, hud, camera, renderer, scene, title, pause, mapUi, newGame, openMap, pauseGame, radio, sound, engineSound, sirenSounds };

// The camera follows Andrei (or flies over the city on the title screen); its centre ray is the
// crosshair the next simulation step aims along.
function updateCamera(frameDt) {
  const p = state.player;
  setNearPlane(state.phase === 'title' ? NEAR_PLANE.title : NEAR_PLANE.play);
  if (state.phase === 'title') flyoverCamera(camera, state.time, hyperflop);
  else if (!api.cameraOverride) {
    const gun = p.mode === 'foot' && p.arsenal.current !== 'fists';
    const seated = p.mode === 'car' || p.mode === 'passenger';
    cam.update({ x: p.x, y: p.y, z: p.z, heading: p.heading, speed: p.speed, gun, aiming: p.aim.raised }, seated, input.takeMouse(), input.held('lookBack'), world.collision, frameDt);
  }
}

// A frame: everything that moves is drawn at its pose `alpha` of the way from the last step to
// this one (render/frame-blend.js), then put back for the next step. Tests and screenshot mode
// call it without an alpha and get the step exactly as it landed.
function render(alpha) {
  blend.pose(sim, alpha);
  try {
    drawFrame();
  } finally {
    blend.restore();
  }
}

function drawFrame() {
  const now = performance.now();
  const frameDt = api.fixedFrames ? SIM_DT : Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  world.sky.fogScale = state.phase === 'title' ? 2.4 : 1;
  updateCamera(frameDt);
  syncScene(sim, art);
  // skids, smoke, sparks and fire move only while the city does (not under the pause menu)
  const running = state.phase === 'play' || state.phase === 'title' || state.phase === 'result';
  art.vehicleFx.update(sim, running ? frameDt : 0, renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
  setCarLightsGlow(world.sky.glow);
  art.andrei.root.visible &&= state.phase !== 'title';
  const story = storyView(sim);
  const activity = activityView(sim);
  placeJobMarker(story, activity);
  world.showStory(storyLooks(state.story));
  world.showPosters(state.progress.posters);
  markers.update(state.time);
  post.render(scene, camera);
  updateEngineSound(sound, engineSound, state);
  updateSirenSounds(sound, sirenSounds, sim, frameDt);
  updateRadio(sound, radio, state, talking(state.dialogue));
  phoneSounds(sound, state.phone, phoneMemo);
  if (state.phase !== 'title') {
    refreshBlips(story, activity);
    const view = buildHudView(sim, cam, blips, story, camera.fov, activity);
    hudRoute = view.route;
    // the radio: its panel, and the host's links and the ads as subtitles when nobody else talks
    view.radio = radioView(radio, state);
    if (!view.subtitle && view.radio?.line) view.subtitle = view.radio.line;
    const hint = story.prompt ?? (story.job ? null : activity.prompt) ?? interactionHint(sim);
    view.prompt = hint && { ...hint, screen: toScreen(hint.x, hint.y, hint.z) };
    hud.update(view);
  }
  credits.update(creditsDue(state) ? state.time - state.story.ending.creditsAt : null);
}

// A world point on screen, in CSS pixels, or null when it is behind the camera.
const projected = new THREE.Vector3();
function toScreen(x, y, z) {
  projected.set(x, y, z).project(camera);
  if (projected.z > 1) return null;
  return { x: (projected.x + 1) / 2 * window.innerWidth, y: (1 - projected.y) / 2 * window.innerHeight };
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  post.setSize();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// A small handle for screenshot mode and headless play-tests. Without a render per step the
// camera still follows, so aiming works the same.
api.steps = (n, everyFrame = true) => {
  for (let i = 0; i < n; i++) {
    step(SIM_DT);
    if (everyFrame) render();
    else updateCamera(SIM_DT);
  }
  render();
};
// one simulation step and the camera, without drawing: play-tests drive many of these per frame
api.tick = () => {
  step(SIM_DT);
  updateCamera(SIM_DT);
};
api.render = render;
api.save = () => saveGame(state, 'safehouse', saveCard());
window.__ditbury = api;

if (params.has('shot')) {
  api.fixedFrames = true;
  const { runShot } = await import('./dev/shot-mode.js');
  await runShot(api, params.get('shot'));
  api.shotReady = true;
} else if (params.has('test')) {
  api.fixedFrames = true;
  state.phase = 'play';
  hud.show(true);
  sim.populate();
  cam.yaw = Math.PI;
} else {
  showTitle();
  startFixedStepLoop({ step, render });
}
api.ready = true;
