// One step and one frame of the game. A step runs the simulation (on the title screen too, with
// nobody at the keys), then what follows from it in play: the feed, sounds, crash effects, camera
// shake, saving, the radio dial, and the BOOKED / FLATLINED card until the respawn. A frame places
// the camera, syncs the scene, moves skids, smoke and fire, sets the job's ring on the street,
// draws the city, runs engine, sirens and radio, and builds the HUD: radar blips, the GPS route,
// the radio's subtitles, the floating key prompt.
import * as THREE from 'three';
import { storyView, storyLooks } from '../missions/mission-runner.js';
import { activityView } from '../activities/index.js';
import { STREET_RACES, startRing } from '../activities/street-races.js';
import { settleOutcome } from './respawn.js';
import { stepSaving } from '../systems/save.js';
import { cityEventBlip } from '../systems/city-events.js';
import { buildHudView } from '../ui/hud-view.js';
import { feedForEvents } from '../ui/feed-lines.js';
import { interactionHint } from '../ui/interaction-hint.js';
import { creditsDue } from '../story/ending.js';
import { talking } from '../story/dialogue.js';
import { flyoverCamera } from '../render/flyover-camera.js';
import { createMarkers } from '../render/markers.js';
import { syncScene } from '../render/scene-sync.js';
import { setCarLightsGlow } from '../vehicles/car-models.js';
import { SIM_DT } from '../core/fixed-step-loop.js';
import { updateRadio, radioView, tuneNext } from '../radio/radio.js';
import { playEventSounds, phoneSounds } from '../audio/sfx.js';
import { updateEngineSound } from '../audio/engine-sound.js';
import { updateSirenSounds } from '../audio/sirens.js';

// The near plane sets the depth precision: 0.4 m in play, so the camera can press in behind
// Andrei against a wall, but 5 m on the high title fly-over, where the thin layers of road, kerb,
// lawn and pool 500 m away flickered through each other at 0.3 m.
export const NEAR_PLANE = { title: 5, play: 0.4 };

// g: the game's shared parts from main.js; phases: createPhases() (saving, its card and feed lines)
export function createFrame(g, phases) {
  const { sim, state, world, scene, camera, renderer, input, cam, art, blend, hud, post, sound, radio } = g;
  const { safehouse, towYard, hyperflop } = world.city.landmarks;
  const phoneMemo = {};
  let outcome = null;
  let lastFrame = performance.now();

  // ---- the radar's blips ----
  const fixedBlips = [
    { ...safehouse, kind: 'safehouse' }, { ...towYard, kind: 'yard' },
    ...world.city.landmarks.sprayShops.map((s) => ({ x: s.x, z: s.z, kind: 'spray' })),
    // speedboats to take: one marker per mooring (the pier, the quay), and Preston's yacht
    ...['pier', 'quay'].map((where) => world.city.marina.berths.find((b) => b.where === where)).map((b) => ({ x: b.x, z: b.z, kind: 'boat', label: 'Speedboats' })),
    { x: world.city.marina.yacht.x, z: world.city.marina.yacht.z, kind: 'yacht', label: 'GOLDEN PARACHUTE' },
  ];
  const blips = [];
  // this frame's blips: the fixed places, the side activities' places, every pick-up still lying
  // there, the car Charles dropped, and the story's '!' (next job) or '★' (the current
  // objective), drawn last so it sits on top
  g.refreshBlips = (story, activity) => {
    blips.length = 0;
    blips.push(...fixedBlips);
    if (activity) blips.push(...activity.blips);
    for (const it of sim.pickups.items) if (!it.taken) blips.push({ x: it.x, z: it.z, kind: 'pickup' });
    const towed = state.favours?.dropped?.car;
    if (towed) blips.push({ x: towed.x, z: towed.z, kind: 'tow', label: "CHARLES'S CAR" });
    const happening = cityEventBlip(sim);
    if (happening) blips.push(happening);
    if (story.extraBlips) blips.push(...story.extraBlips);
    if (story.blip) blips.push(story.blip);
    return blips;
  };

  // ---- rings on the street ----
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

  // ---- a step ----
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
        stepSaving(state, safehouse, dt, phases.onSaved, phases.saveCard);
        // in a vehicle, Q (the next-weapon key on foot) turns the radio dial
        const seated = state.player.mode === 'car' || state.player.mode === 'passenger';
        if (seated && input.tapped('nextWeapon')) tuneNext(radio);
      }
      if (state.phase === 'result') {
        outcome = settleOutcome(sim, state.result.kind);
        g.resultCard.show(state.result.kind, outcome.details);
      }
    } else if (state.phase === 'result') {
      state.result.timer -= dt;
      if (state.result.timer <= 0) {
        outcome.respawn();
        g.resultCard.hide();
        state.phase = 'play';
      }
    }
    input.endStep();
    state.events.length = 0;
  }

  // The camera follows Andrei (or flies over the city on the title screen); its centre ray is the
  // crosshair the next simulation step aims along.
  function updateCamera(frameDt) {
    const p = state.player;
    const near = state.phase === 'title' ? NEAR_PLANE.title : NEAR_PLANE.play;
    if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
    if (state.phase === 'title') flyoverCamera(camera, state.time, hyperflop);
    else if (!g.api.cameraOverride) {
      const gun = p.mode === 'foot' && p.arsenal.current !== 'fists';
      const seated = p.mode === 'car' || p.mode === 'passenger';
      cam.update({ x: p.x, y: p.y, z: p.z, heading: p.heading, speed: p.speed, gun, aiming: p.aim.raised }, seated, input.takeMouse(), input.held('lookBack'), world.collision, frameDt);
    }
  }

  // A world point on screen, in CSS pixels, or null when it is behind the camera.
  const projected = new THREE.Vector3();
  function toScreen(x, y, z) {
    projected.set(x, y, z).project(camera);
    if (projected.z > 1) return null;
    return { x: (projected.x + 1) / 2 * window.innerWidth, y: (1 - projected.y) / 2 * window.innerHeight };
  }

  // ---- a frame ----
  function drawFrame() {
    const now = performance.now();
    const frameDt = g.api.fixedFrames ? SIM_DT : Math.min(0.1, (now - lastFrame) / 1000);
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
    world.showWantedNotice(state.wantedNotice);
    markers.update(state.time, state.player);
    post.render(scene, camera);
    updateEngineSound(sound, g.engineSound, state);
    updateSirenSounds(sound, g.sirenSounds, sim, frameDt);
    updateRadio(sound, radio, state, talking(state.dialogue));
    phoneSounds(sound, state.phone, phoneMemo);
    if (state.phase !== 'title') {
      const view = buildHudView(sim, cam, g.refreshBlips(story, activity), story, camera.fov, activity);
      g.hudRoute = view.route;
      // the radio: its panel, and the host's links and the ads as subtitles when nobody else talks
      view.radio = radioView(radio, state);
      if (!view.subtitle && view.radio?.line) view.subtitle = view.radio.line;
      const hint = story.prompt ?? (story.job ? null : activity.prompt) ?? interactionHint(sim);
      view.prompt = hint && { ...hint, screen: toScreen(hint.x, hint.y, hint.z) };
      hud.update(view);
    }
    g.credits.update(creditsDue(state) ? state.time - state.story.ending.creditsAt : null);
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

  return { step, render, updateCamera };
}
