// The single game state object: everything the simulation reads and writes lives here, so a save
// is a slice of it and screenshot mode can set up any scene by filling it in.
import { createArsenal } from '../combat/weapons.js';
import { createAim } from '../combat/aiming.js';
import { createDialogue } from '../story/dialogue.js';
import { createPhone } from '../story/phone.js';
import { createProgress } from '../systems/progression.js';

// The story so far: jobs passed, the job in progress, a failed job's retry window, the last card.
export function createStory() {
  return { done: [], active: null, retry: null, card: null, ringArmed: true };
}

export const START_HOUR = 17.2; // golden hour over the bay
export const CLOCK_RATE = 1 / 60; // in-game hours per real second: a day lasts 24 minutes

export function createGameState(seed, spawn) {
  return {
    seed,
    time: 0,
    hour: START_HOUR,
    phase: 'title', // title | play | paused | result
    money: 250,
    player: {
      x: spawn.x, y: 0.18, z: spawn.z, vx: 0, vy: 0, vz: 0, heading: spawn.heading ?? 0,
      onGround: true, speed: 0, gait: 0, phase: 0, stamina: 1, sprinting: false,
      health: 100, armor: 0, mode: 'foot', car: null, enterTimer: 0, punch: 0,
      arsenal: createArsenal(), aim: createAim(), flinch: 0, dying: 0, down: 0, lastHurt: -99, lastHit: null,
    },
    district: null,
    stats: {
      carsStolen: 0, distanceDriven: 0, peopleKnocked: 0, timesBooked: 0, timesFlatlined: 0, bestChaseSeconds: 0,
      shotsFired: 0, shotsHit: 0, headshots: 0, officersDowned: 0,
    },
    story: createStory(),
    progress: createProgress(), // STREET REP and the side activities' record (systems/progression.js)
    combo: null, // the driving combo chain under way, made on the first step (systems/driving-combos.js)
    dialogue: createDialogue(),
    phone: createPhone(),
    shots: [],  // recent bullets, for tracers and impact puffs (see combat/ballistics.js)
    events: [], // what happened this step, read by sound, HUD and crime systems, then cleared
  };
}

export function emit(state, type, data = {}) {
  state.events.push({ type, ...data });
}
