// The story runner. Between jobs it puts the next job's start ring (a yellow '!') on the map;
// walking or driving into it with no stars on Andrei starts the job. A job is a list of stages,
// each with an objective in words, a marker, and a check that says done, failed (with the reason
// in words) or not yet. Passing pays out and shows MISSION PASSED with the story count, the job's
// numbers (time, accuracy, takedowns, heat, combo, REP) and the next job; failing
// shows MISSION FAILED with the reason and gives ten seconds to press E and try again. BOOKED
// and FLATLINED fail the job in progress.
import { STORY_LENGTH, MISSIONS, missionById, nextMission, playable } from './index.js';
import { say, clearDialogue } from '../story/dialogue.js';
import { receiveText, startCall } from '../story/phone.js';
import { emit } from '../core/game-state.js';
import { ditburyOffline } from '../systems/ditburyos.js';
import { startJobStats, stepJobStats, jobStatsRows } from '../systems/job-stats.js';

// Distances in metres, times in seconds. A start ring only re-arms once Andrei is `rearm` m away,
// so standing in it after a fail never restarts the job by itself; a car at or under `wreck`
// health counts as wrecked for every job, so "the car is gone" means the same thing everywhere.
export const RUNNER = { ringRadius: 3.2, rearm: 7, retryWindow: 10, cardSeconds: 4.5, passedSeconds: 7, wreck: 8 };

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
    held: (action) => !!run.input?.held(action), // a key held down this step (E at a hack panel)
    wrecked: (car) => car.health <= RUNNER.wreck,
    pay: (amount) => { state.money += amount; },
    spawnCar(type, x, z, heading, paint) {
      const car = sim.fleet.spawn(type, x, z, heading, paint);
      car.persistent = true;
      run.cars.push(car);
      return car;
    },
    spawnPerson(x, z, heading, mode, look) {
      const ped = sim.addPerson(x, z, heading, mode, look);
      ped.mission = true;
      ped.timer = 1e9;
      run.people.push(ped);
      return ped;
    },
    removePerson: (ped) => sim.removePerson(ped),
    leaveCar: () => sim.leaveCar(),
  };
}

function startMission(sim, mission) {
  const { state } = sim;
  const story = state.story;
  const run = { id: mission.id, stage: 0, time: 0, stageTime: 0, vars: {}, cars: [], people: [], stats: startJobStats(state) };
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

// Cars and people the job spawned go away, except the car Andrei is sitting in; a job with
// its own cast (MADDOX SECURE, say) sends them home too.
function cleanUp(sim, run) {
  missionById(run.id).cleanUp?.(run.ctx);
  const p = sim.state.player;
  for (const car of run.cars) {
    car.persistent = false;
    if (p.car === car || p.enterCar === car) continue;
    car.driver = null; // a mission driver (the Ghost) leaves the traffic list with its car
    sim.fleet.remove(car);
  }
  for (const ped of run.people) sim.removePerson(ped);
}

function passMission(sim, mission) {
  const { state } = sim;
  const story = state.story;
  const run = story.active;
  mission.passed?.(run.ctx);
  state.money += mission.pay;
  story.done.push(mission.id);
  // the card: pay and story count, the job's own numbers, and the job that comes next
  const following = MISSIONS[mission.number];
  story.card = {
    kind: 'passed', title: mission.title, lines: [`+$${mission.pay.toLocaleString('en-US')}`, `Story ${story.done.length}/${STORY_LENGTH}`], time: state.time,
    stats: jobStatsRows(run.stats, state, mission.pay),
    next: following ? { label: `NEXT · JOB ${following.number}/${STORY_LENGTH}`, title: following.title, line: following.brief } : { label: 'NEXT', title: 'THE ENDING', line: 'Charles has a plan for what comes after.' },
  };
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
  sim.leaveCar();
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
  run.input = input;
  stepJobStats(run.stats, state);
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

// The job box's NEXT line: what the stage itself says comes next (a heat stage: the delivery),
// else the next stage's goal, else the pay and the job after this one.
function upNext(run, mission) {
  const stage = mission.stages[run.stage];
  const then = typeof stage.then === 'function' ? stage.then(run.ctx) : stage.then;
  if (then) return then;
  const after = mission.stages[run.stage + 1];
  if (after) {
    try {
      return typeof after.goal === 'function' ? after.goal(run.ctx) : after.goal;
    } catch {
      return null; // that stage's goal needs what its own start sets up
    }
  }
  const following = MISSIONS[mission.number];
  return `Payday: +$${mission.pay.toLocaleString('en-US')}${following ? `, then JOB ${following.number}/${STORY_LENGTH} ${following.title}` : ', then the ending'}`;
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
    // a stage against the clock shows what is left beside the job's title
    const left = stage.timeLeft?.(run.ctx);
    const clock = left === undefined ? null : `${Math.floor(Math.max(0, left) / 60)}:${String(Math.floor(Math.max(0, left) % 60)).padStart(2, '0')}`;
    return {
      // with where the job sits in the story, how far into it Andrei is (JOB 4/8, stage 3 of 4),
      // the clock if there is one, and what comes after this stage
      objective: {
        title: mission.title, text: goal, clock, next: upNext(run, mission),
        progress: { job: mission.number, of: STORY_LENGTH, stage: run.stage + 1, stages: mission.stages.length },
      },
      marker: target ? { x: target.x, z: target.z } : null,
      blip: target ? { x: target.x, z: target.z, kind: 'target', label: mission.title } : null,
      // more places that count (OPEN SOURCE's three billboards), on the radar and the map
      extraBlips: (stage.blips?.(run.ctx) ?? []).map((b) => ({ x: b.x, z: b.z, kind: 'target', label: b.label ?? mission.title })),
      prompt: stage.prompt?.(run.ctx) ?? null, // the job's own floating key prompt, if it has one here
      job: mission.title,
    };
  }
  if (story.retry) {
    const mission = missionById(story.retry.id);
    const left = Math.ceil(story.retry.until - state.time);
    const text = state.wanted.stars ? `Lose the stars, then press E to retry ${mission.title} (${left})` : `Press E to retry ${mission.title} (${left})`;
    return { objective: { title: 'MISSION FAILED', text, progress: { job: mission.number, of: STORY_LENGTH } }, marker: null, blip: null, job: null };
  }
  const next = nextMission(story);
  if (!next || !playable(next)) {
    return { objective: next ? { title: 'FREE ROAM', text: `Next job, ${next.title}: Charles will call when it is ready.` } : null, marker: null, blip: null, job: null };
  }
  const at = next.startAt(sim.world.city);
  return {
    objective: { title: next.title, text: `Next job: the yellow ! ${next.where}`, next: next.brief, progress: { job: next.number, of: STORY_LENGTH } },
    marker: { x: at.x, z: at.z },
    blip: { x: at.x, z: at.z, kind: 'mission', label: next.title },
    job: null,
  };
}

export const storyProgress = (story) => `${story.done.length}/${STORY_LENGTH}`;

// What the story has done to how the city looks: the launch wall crashes in LIVE FIRE, the
// billboards go over to Preston's leaked chat at OPEN SOURCE's third hack, and the DitburyOS core
// goes dark at KILL SWITCH. A job in progress can show it early through its vars; once passed,
// it stays.
export function storyLooks(story) {
  const vars = story.active?.vars ?? {};
  return {
    launchCrashed: story.done.includes('live-fire') || !!vars.launchCrashed,
    leaked: story.done.includes('open-source') || !!vars.leaked,
    coreDead: ditburyOffline(story),
    humanTaxi: story.done.includes('kill-switch'), // the sign over Charles's gate
  };
}
