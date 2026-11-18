// The story runner. Between jobs it puts the next job's start ring (a yellow '!') on the map;
// walking or driving into it with no stars on Andrei starts the job. A job is a list of stages,
// each with an objective in words, a marker, and a check that says done, failed (with the reason
// in words) or not yet. Passing pays out and shows MISSION PASSED with the story count; failing
// shows MISSION FAILED with the reason and gives ten seconds to press E and try again. BOOKED
// and FLATLINED fail the job in progress.
import { STORY_LENGTH, missionById, nextMission, playable } from './index.js';
import { say, clearDialogue } from '../story/dialogue.js';
import { receiveText, startCall } from '../story/phone.js';
import { addPersonAt, removePerson } from '../ai/pedestrians.js';
import { exitCar } from '../vehicles/enter-exit.js';
import { emit } from '../core/game-state.js';

export const RUNNER = { ringRadius: 3.2, rearm: 7, retryWindow: 10, cardSeconds: 4.5, wreck: 8 };

// What a job's stages see: the world, its own scratch space, and verbs for the story.
function makeContext(sim, run, mission) {
  const { state } = sim;
  const p = state.player;
  return {
    sim, state, mission, city: sim.world.city, vars: run.vars,
    say: (lines) => say(state.dialogue, lines),
    text: (from, body) => receiveText(state.phone, from, body, state.time),
    call: (from, lines) => startCall(state.phone, state.dialogue, from, lines, state.time),
    near: (pt, r) => Math.hypot(p.x - pt.x, p.z - pt.z) < r,
    driving: (car) => p.mode === 'car' && p.car === car,
    slow: () => Math.abs(p.speed) < 2.5,
    stars: () => state.wanted.stars,
    stageTime: () => run.stageTime,
    wrecked: (car) => car.health <= RUNNER.wreck,
    pay: (amount) => { state.money += amount; },
    spawnCar(type, x, z, heading, paint) {
      const car = sim.fleet.spawn(type, x, z, heading, paint);
      car.persistent = true;
      run.cars.push(car);
      return car;
    },
    spawnPerson(x, z, heading, mode, look) {
      const ped = addPersonAt(sim.crowd, x, z, heading, mode, look);
      ped.mission = true;
      ped.timer = 1e9;
      run.people.push(ped);
      return ped;
    },
    removePerson: (ped) => removePerson(sim.crowd, ped),
    leaveCar: () => { if (p.mode === 'car') exitCar(state, sim.world); },
  };
}

function startMission(sim, mission) {
  const { state } = sim;
  const story = state.story;
  const run = { id: mission.id, stage: 0, time: 0, stageTime: 0, vars: {}, cars: [], people: [] };
  story.active = run;
  story.retry = null;
  run.ctx = makeContext(sim, run, mission);
  mission.setup?.(run.ctx);
  story.card = { kind: 'start', title: mission.title, lines: [`Mission ${mission.number} of ${STORY_LENGTH}`, mission.brief], time: state.time };
  emit(state, 'missionStart', { id: mission.id });
  enterStage(run, mission);
}

function enterStage(run, mission) {
  run.stageTime = 0;
  mission.stages[run.stage].enter?.(run.ctx);
}

// Cars and people the job spawned go away, except the car Andrei is sitting in.
function cleanUp(sim, run) {
  const p = sim.state.player;
  for (const car of run.cars) {
    car.persistent = false;
    if (p.car === car || p.enterCar === car) continue;
    car.driver = null; // a mission driver (the Ghost) leaves the traffic list with its car
    sim.fleet.remove(car);
  }
  for (const ped of run.people) removePerson(sim.crowd, ped);
}

function passMission(sim, mission) {
  const { state } = sim;
  const story = state.story;
  const run = story.active;
  mission.passed?.(run.ctx);
  state.money += mission.pay;
  story.done.push(mission.id);
  story.card = { kind: 'passed', title: mission.title, lines: [`+$${mission.pay.toLocaleString('en-US')}`, `Story ${story.done.length}/${STORY_LENGTH}`], time: state.time };
  cleanUp(sim, run);
  story.active = null;
  story.ringArmed = false;
  emit(state, 'missionPassed', { id: mission.id, pay: mission.pay });
}

export function failMission(sim, reason) {
  const { state } = sim;
  const story = state.story;
  const run = story.active;
  if (!run) return;
  const mission = missionById(run.id);
  story.card = { kind: 'failed', title: mission.title, lines: [reason], time: state.time };
  story.retry = { id: mission.id, until: state.time + RUNNER.retryWindow };
  cleanUp(sim, run);
  clearDialogue(state.dialogue);
  story.active = null;
  story.ringArmed = false;
  emit(state, 'missionFailed', { id: mission.id, reason });
}

// Quitting to the title: the job in progress is dropped quietly, its cars and people with it.
export function endStory(sim) {
  const run = sim.state.story.active;
  if (run) cleanUp(sim, run);
  sim.state.story.active = null;
}

// E inside the retry window: back to the job's start, on foot, and go again.
function retry(sim, mission) {
  const { state } = sim;
  const p = state.player;
  if (p.mode === 'car') exitCar(state, sim.world);
  const at = mission.startAt(sim.world.city);
  Object.assign(p, { mode: 'foot', x: at.x, z: at.z, vx: 0, vz: 0 });
  startMission(sim, mission);
}

export function stepStory(sim, input, dt) {
  const { state } = sim;
  const story = state.story;
  if (state.phase === 'result') {
    if (story.active) failMission(sim, state.result.kind === 'booked' ? 'BOOKED: the job went down with Andrei' : 'FLATLINED: the job died with Andrei');
    return;
  }
  if (state.phase !== 'play') return;
  if (story.retry) {
    const mission = missionById(story.retry.id);
    if (state.time > story.retry.until) story.retry = null;
    else if (input.tapped('interact') && state.wanted.stars === 0) { retry(sim, mission); return; }
  }
  const run = story.active;
  if (!run) { watchStartRing(sim, story); return; }
  const mission = missionById(run.id);
  const stage = mission.stages[run.stage];
  run.time += dt;
  run.stageTime += dt;
  const failed = stage.failIf?.(run.ctx) ?? mission.failIf?.(run.ctx);
  if (failed) { failMission(sim, failed); return; }
  const result = stage.update(run.ctx, dt);
  if (typeof result === 'string') { failMission(sim, result); return; }
  if (result !== true) return;
  run.stage++;
  if (run.stage >= mission.stages.length) passMission(sim, mission);
  else enterStage(run, mission);
}

// The next job's ring: armed again once Andrei has stepped away from it.
function watchStartRing(sim, story) {
  const mission = nextMission(story);
  if (!mission || !playable(mission)) return;
  const p = sim.state.player;
  const at = mission.startAt(sim.world.city);
  const d = Math.hypot(p.x - at.x, p.z - at.z);
  if (d > RUNNER.rearm) story.ringArmed = true;
  if (story.ringArmed && !story.retry && d < RUNNER.ringRadius && sim.state.wanted.stars === 0 && p.mode !== 'entering') startMission(sim, mission);
}

// What the HUD, the radar and the map show of the story this frame.
export function storyView(sim) {
  const { state } = sim;
  const story = state.story;
  const run = story.active;
  if (run) {
    const mission = missionById(run.id);
    const stage = mission.stages[run.stage];
    const goal = typeof stage.goal === 'function' ? stage.goal(run.ctx) : stage.goal;
    const target = stage.marker?.(run.ctx) ?? null;
    return {
      objective: { title: mission.title, text: goal },
      marker: target ? { x: target.x, z: target.z } : null,
      blip: target ? { x: target.x, z: target.z, kind: 'target', label: mission.title } : null,
      job: mission.title,
    };
  }
  if (story.retry) {
    const mission = missionById(story.retry.id);
    const left = Math.ceil(story.retry.until - state.time);
    const text = state.wanted.stars ? `Lose the stars, then press E to retry ${mission.title} (${left})` : `Press E to retry ${mission.title} (${left})`;
    return { objective: { title: 'MISSION FAILED', text }, marker: null, blip: null, job: null };
  }
  const next = nextMission(story);
  if (!next || !playable(next)) {
    return { objective: next ? { title: 'FREE ROAM', text: `Next job, ${next.title}: Charles will call when it is ready.` } : null, marker: null, blip: null, job: null };
  }
  const at = next.startAt(sim.world.city);
  return {
    objective: { title: 'NEXT JOB', text: `${next.title}: the yellow ! ${next.where}` },
    marker: { x: at.x, z: at.z },
    blip: { x: at.x, z: at.z, kind: 'mission', label: next.title },
    job: null,
  };
}

export const storyProgress = (story) => `${story.done.length}/${STORY_LENGTH}`;
