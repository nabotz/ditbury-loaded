// The game's phases and the screens that go with them: the title (with the SAVE FILE card), play,
// paused (the STATS page, the city map, settings) and back to the title; a new game, continuing a
// save, saving at Andrei's flat and every minute; and the keys that move between them (Esc or P,
// M, Enter). Result cards (BOOKED, FLATLINED) are run by frame.js.
import { endStory, storyView } from '../missions/mission-runner.js';
import { nextMission } from '../missions/index.js';
import { activityView, stopActivities } from '../activities/index.js';
import { repView } from '../systems/progression.js';
import { completionView } from '../systems/completion.js';
import { clearWanted } from '../systems/wanted.js';
import { endCityEvent } from '../systems/city-events.js';
import { saveGame, loadGame, describeSave, readSaveCard, loadSettings, storeSettings } from '../systems/save.js';
import { districtAt } from '../world/districts.js';
import { createGameState } from '../core/game-state.js';
import { createTitleScreen } from '../ui/title-screen.js';
import { createPauseMenu } from '../ui/pause-menu.js';
import { createSettingsPanel } from '../ui/settings.js';
import { createCityMap } from '../ui/city-map.js';
import { CAMERA_TUNING } from '../render/chase-camera.js';
import { creditsDue, closeCredits } from '../story/ending.js';

// g: the game's shared parts from main.js (sim, state, hud, cam, sound, renderer, world, api, seed,
// cityMap, and frame.js's refreshBlips and the HUD's last GPS route)
export function createPhases(g) {
  const { sim, state, hud, cam, world } = g;
  const { safehouse, hyperflop } = world.city.landmarks;
  const posterCount = () => sim.activities.posters.list.length;

  const settings = loadSettings();
  function applySettings(s) {
    cam.sensitivity = 0.0026 * s.sensitivity;
    cam.invertY = s.invertY;
    cam.view = s.camera;
    CAMERA_TUNING.fovBase = s.fov;
    hud.setSize(s.hudSize);
    g.sound.setVolume(s.volume);
  }
  applySettings(settings);
  const settingsUi = createSettingsPanel(document.body, settings, (s) => { applySettings(s); storeSettings(s); });
  const mapUi = createCityMap(document.body, g.cityMap, world.city);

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
    if (!g.api.fixedFrames) g.renderer.domElement.requestPointerLock?.()?.catch?.(() => {});
  }

  // A fresh run: Andrei on his doorstep with $250, the story at its start, nobody after him.
  function resetRun() {
    const fresh = createGameState(g.seed, { x: safehouse.x, z: safehouse.z, heading: Math.PI });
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
    endCityEvent(sim);
    state.progress = fresh.progress;
    state.combo = fresh.combo;
    state.favours = null; // Charles's favours start fresh (story/phone-favours.js)
    state.wantedNotice = null; // and no car of his is on the DPD's billboards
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
    pause.show(state, describeSave() ?? 'Not saved yet. Walk into the green ring at Andrei\'s flat to save.', repView(state), completionView(state, posterCount()));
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
    const blips = g.refreshBlips(storyView(sim), activityView(sim));
    const posterList = sim.activities.posters.list;
    mapUi.open({
      player: state.player, police, search: state.wanted.search, blips, route: g.hudRoute,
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

  // What a save notes for the title's SAVE FILE card: the share of the city done, the district, the
  // next job.
  function saveCard() {
    const next = nextMission(state.story);
    return {
      percent: completionView(state, posterCount()).percent,
      district: districtAt(state.player.x, state.player.z).name,
      next: next ? `${next.number}/8 · ${next.title}` : null,
    };
  }

  function onSaved(kind) {
    if (kind === 'auto') hud.feed.push('AUTOSAVED', 'Progress saved.', 'good', state.time);
    else if (kind === 'safehouse') hud.feed.push("SAVED AT ANDREI'S FLAT", '14 Calle Mango. The parrots approve.', 'good', state.time);
    else hud.feed.push('TOO HOT TO SAVE', 'Lose the stars before you lead the DPD home.', 'crime', state.time);
  }

  const title = createTitleScreen(document.body, { onNew: newGame, onContinue: continueGame, onSettings: () => settingsUi.open() });
  const pause = createPauseMenu(document.body, { onResume: resume, onMap: openMap, onSettings: () => settingsUi.open(), onQuit: quitToTitle });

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
    if (!document.pointerLockElement && state.phase === 'play' && !g.api.fixedFrames) pauseGame();
  });

  return {
    title, pause, mapUi, showTitle, newGame, openMap, pauseGame, saveCard, onSaved,
    save: () => saveGame(state, 'safehouse', saveCard()),
    settings,
    // settings for this run only, not stored (a staged scene, a play-test)
    useSettings(patch) { applySettings(Object.assign(settings, patch)); },
  };
}
