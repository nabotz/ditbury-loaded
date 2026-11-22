// HUMAN TAXI: "drivers who actually talk to you", Charles's side hustle and, after KILL SWITCH,
// Andrei's company. In a DitCab (and after the story in any car) E goes on duty: a fare waves at
// a kerb somewhere near, Andrei pulls in beside them, and drives them across Ditbury against the
// clock while the meter runs. A quick, clean ride earns a big tip and five stars; fares in a row
// build a streak bonus. Wanted stars, a wreck or getting out loses the fare.
import { randomKerbSpot } from '../world/street-spots.js';
import { receiveText } from '../story/phone.js';
import { say } from '../story/dialogue.js';
import { emit } from '../core/game-state.js';
import { addRep, hasPerk, REP_FOR } from '../systems/progression.js';
import { blockCentre, BLOCK_HALF } from '../world/road-network.js';

export const HUMAN_TAXI = {
  pickupMin: 110, pickupMax: 340, tripMin: 320, tripMax: 780,
  stopRadius: 9.5, stopSpeed: 2.5, flagFall: 15, per100m: 6.5,
  parSpeed: 8, parSlack: 30, lateGrace: 45, nextFare: 5, bailStars: 2, streakBonus: 25,
  tips: [0, 0, 0.08, 0.18, 0.32], // by the stars the fare gives, 1 to 5
};

// DitCab ranks where a cab waits with the keys in: Plaza Tamarind, Founders Green, the beach.
export const TAXI_RANKS = [
  { x: blockCentre(2) + 10, z: blockCentre(1) - (BLOCK_HALF - 1.4), heading: -Math.PI / 2 },
  { x: blockCentre(4), z: blockCentre(5) - (BLOCK_HALF - 1.4), heading: Math.PI / 2 },
  { x: blockCentre(6) - 12, z: blockCentre(9) + (BLOCK_HALF - 1.4), heading: Math.PI / 2 },
];

// Ditbury's riders, and what they say once they realise there is a person driving.
const RIDERS = [
  ['DOLORES', 'A human! Do you need a tip or a hug? I have both.'],
  ['MX. FINCH', 'My robotaxi took me to the airport twice. I live next door to it.'],
  ['BIG RAY', 'I am a prompt engineer. I engineer prompts. Promptly.'],
  ['PRIYA', 'Take the scenic route. My Glide only knows the efficient one.'],
  ['TOMASZ', 'You talk! The robot only ever says RECALCULATING.'],
  ['AUNTIE GRACE', 'I own four thousand $DITCOIN. That is about nine dollars today.'],
  ['KAI', 'Preston Maddox liked my post once. I have not slept since.'],
  ['SENORA RUIZ', 'Drive like you are late, cariño. I am.'],
  ['BRAD', 'I work in Disruption. Mostly I disrupt brunch.'],
  ['NURSE OKAFOR', 'Twelve-hour shift. Please do not hit anything I would have to fix.'],
  ['COACH BENNY', 'Floor it! I have a team of nine-year-olds and no patience.'],
  ['INES', 'The last cab asked me to rate my own face. Five stars, obviously.'],
];

export function createHumanTaxi(rng) {
  return { rng, onDuty: false, fare: null, streak: 0, next: 0, rider: 0 };
}

// Is this car one Andrei can take fares in? A DitCab always; after the story, any car with a
// back seat (Human Taxi is open for business, see story/ending.js).
export function fareCar(state, car) {
  if (!car || car.spec.boat || car.spec.bike || car.type === 'police') return false;
  if (car.type === 'taxi') return true;
  return state.story.done.includes('kill-switch');
}

const busy = (sim) => !!sim.state.story.active || sim.state.wanted.stars > 0 || !!sim.activities.races.race;

function goOnDuty(sim, taxi) {
  taxi.onDuty = true;
  taxi.next = sim.state.time + 1.5;
  emit(sim.state, 'taxiDuty', { on: true });
}

export function goOffDuty(sim, taxi, reason) {
  if (taxi.fare) loseFare(sim, taxi, reason ?? 'You went off duty. They booked a Glide.');
  taxi.onDuty = false;
  emit(sim.state, 'taxiDuty', { on: false });
}

// A new fare waits at a kerb some way off, waving.
function newFare(sim, taxi) {
  const { state } = sim;
  const p = state.player;
  const spot = randomKerbSpot(taxi.rng, p, HUMAN_TAXI.pickupMin, HUMAN_TAXI.pickupMax);
  const [name, line] = RIDERS[taxi.rider++ % RIDERS.length];
  const ped = sim.addPerson(spot.kerb.x, spot.kerb.z, Math.atan2(spot.lane.x - spot.kerb.x, spot.lane.z - spot.kerb.z), 'idle');
  Object.assign(ped, { mission: true, timer: 1e9, handsUp: 0.45 });
  taxi.fare = { stage: 'pickup', name, line, ped, pickup: spot, drop: null, meters: 0, left: 0, par: 0, health0: 0 };
  emit(state, 'fareWaiting', { name, street: spot.street, district: spot.district });
}

function board(sim, taxi) {
  const fare = taxi.fare;
  const car = sim.state.player.car;
  sim.removePerson(fare.ped);
  fare.ped = null;
  fare.drop = randomKerbSpot(taxi.rng, fare.pickup.lane, HUMAN_TAXI.tripMin, HUMAN_TAXI.tripMax);
  const blocks = Math.abs(fare.drop.lane.x - fare.pickup.lane.x) + Math.abs(fare.drop.lane.z - fare.pickup.lane.z);
  fare.par = Math.round(blocks / HUMAN_TAXI.parSpeed + HUMAN_TAXI.parSlack);
  fare.left = fare.par;
  fare.health0 = car.health;
  fare.stage = 'ride';
  say(sim.state.dialogue, [['PASSENGER', fare.line], ['ANDREI', `${fare.drop.street}, ${fare.drop.district}. Seatbelt, please.`]]);
  emit(sim.state, 'fareAboard', { name: fare.name, dest: `${fare.drop.street}, ${fare.drop.district}`, par: fare.par });
}

// The meter: the flag fall plus a rate per 100 m driven with the fare aboard.
export const meterOf = (fare) => HUMAN_TAXI.flagFall + (fare.meters / 100) * HUMAN_TAXI.per100m;

function dropOff(sim, taxi) {
  const { state } = sim;
  const fare = taxi.fare;
  const car = state.player.car;
  const quick = fare.left / fare.par;
  const dents = fare.health0 - car.health;
  let stars = Math.max(1, Math.min(5, 3 + (quick > 0.2 ? 1 : 0) + (quick > 0.45 ? 1 : 0) - (dents > 10 ? 1 : 0) - (dents > 28 ? 1 : 0)));
  if (fare.left < 0) stars = Math.min(stars, 1); // late: one star and no tip, but they pay the meter
  const meter = Math.round(meterOf(fare));
  const tip = Math.round(meter * HUMAN_TAXI.tips[stars - 1] * (hasPerk(state, 3) ? 1.25 : 1));
  taxi.streak++;
  const bonus = (taxi.streak - 1) * HUMAN_TAXI.streakBonus;
  const pay = meter + tip + bonus;
  state.money += pay;
  const pr = state.progress;
  pr.fares++;
  pr.faresEarned += pay;
  pr.bestStreak = Math.max(pr.bestStreak, taxi.streak);
  // out at the kerb, and off along the sidewalk round their block
  const walker = sim.addPerson(fare.drop.kerb.x, fare.drop.kerb.z, 0, 'walk');
  Object.assign(walker, { i: fare.drop.block[0], j: fare.drop.block[1], corner: 0, timer: 10 });
  emit(state, 'fareDone', { name: fare.name, meter, tip, bonus, pay, stars, streak: taxi.streak, fares: pr.fares });
  addRep(state, REP_FOR.fare + (stars === 5 ? 20 : 0), 'fare');
  taxi.fare = null;
  taxi.next = state.time + HUMAN_TAXI.nextFare;
}

function loseFare(sim, taxi, reason) {
  const fare = taxi.fare;
  if (fare.ped) sim.removePerson(fare.ped);
  else if (sim.state.player.car) {
    const c = sim.state.player.car;
    sim.addPerson(c.x + Math.cos(c.heading) * 2.4, c.z - Math.sin(c.heading) * 2.4, c.heading, 'flee');
  }
  taxi.fare = null;
  taxi.streak = 0;
  taxi.next = sim.state.time + HUMAN_TAXI.nextFare * 2;
  emit(sim.state, 'fareLost', { name: fare.name, reason });
}

// One step. `claimed` says another activity already took this step's E (a race start ring).
export function stepHumanTaxi(sim, input, dt, claimed) {
  const { state } = sim;
  const taxi = sim.activities.taxi;
  const p = state.player;
  const inCab = p.mode === 'car' && fareCar(state, p.car);
  if (inCab && !state.progress.hints.includes('taxi')) {
    state.progress.hints.push('taxi');
    receiveText(state.phone, 'CHARLES', 'A cab! Human Taxi is back: press E to go on duty. Drivers who actually talk to you. Tips are a human right.', state.time);
  }
  if (taxi.onDuty && (!inCab || state.story.active)) {
    goOffDuty(sim, taxi, p.mode === 'foot' ? 'You got out. They left you one star and walked.' : undefined);
    return;
  }
  if (!taxi.onDuty) {
    if (inCab && !claimed && !busy(sim) && input.tapped('interact')) goOnDuty(sim, taxi);
    return;
  }
  if (!claimed && input.tapped('interact')) { goOffDuty(sim, taxi); return; }
  const fare = taxi.fare;
  if (!fare) {
    if (state.time > taxi.next && !state.wanted.stars) newFare(sim, taxi);
    return;
  }
  const car = p.car;
  const slow = Math.abs(car.forward) < HUMAN_TAXI.stopSpeed;
  const near = (spot) => Math.hypot(car.x - spot.lane.x, car.z - spot.lane.z) < HUMAN_TAXI.stopRadius;
  if (car.health <= 8) { loseFare(sim, taxi, 'The cab is wrecked. They are filming it for their followers.'); return; }
  if (fare.stage === 'pickup') {
    if (fare.ped.mode !== 'idle') { loseFare(sim, taxi, 'Your fare ran off. Ditbury is like that.'); return; }
    if (near(fare.pickup) && slow) board(sim, taxi);
    return;
  }
  fare.meters += Math.abs(car.forward) * dt;
  fare.left -= dt;
  if (state.wanted.stars >= HUMAN_TAXI.bailStars) { loseFare(sim, taxi, 'They jumped out at a red light. Zero stars, one police report.'); return; }
  if (fare.left <= -HUMAN_TAXI.lateGrace) { loseFare(sim, taxi, `Too slow. ${fare.name} booked a Glide from the back seat.`); return; }
  if (near(fare.drop) && slow) dropOff(sim, taxi);
}

// What the HUD shows of Human Taxi: the objective, the marker, the meter panel.
export function humanTaxiView(sim) {
  const { state } = sim;
  const taxi = sim.activities.taxi;
  const p = state.player;
  if (!taxi.onDuty) {
    if (p.mode === 'car' && fareCar(state, p.car) && !state.story.active) {
      return {
        hint: { key: 'E', text: 'GO ON DUTY · HUMAN TAXI', at: p.car },
        objective: { title: 'HUMAN TAXI', text: 'Press E to go on duty. Fares wave from the kerb; quick, clean rides tip best.' },
      };
    }
    return null;
  }
  const fare = taxi.fare;
  const streak = taxi.streak > 1 ? ` · STREAK x${taxi.streak}` : '';
  const head = `HUMAN TAXI · FARE ${state.progress.fares + 1}${streak}`;
  if (!fare) {
    return { objective: { title: 'HUMAN TAXI', text: 'On duty. Waiting for a fare to wave you down...' }, panel: { title: head, lines: ['ON DUTY · E TO GO OFF DUTY', `FARES ${state.progress.fares} · EARNED $${state.progress.faresEarned.toLocaleString('en-US')}`] } };
  }
  const away = (spot) => Math.round(Math.hypot(spot.lane.x - p.x, spot.lane.z - p.z));
  if (fare.stage === 'pickup') {
    return {
      objective: { title: 'HUMAN TAXI', text: `Pick up ${fare.name} on ${fare.pickup.street}, ${fare.pickup.district}: stop beside them` },
      marker: fare.pickup.lane, blip: { ...fare.pickup.lane, kind: 'fare', label: fare.name },
      panel: { title: head, lines: [`PICK UP ${fare.name} · ${away(fare.pickup)} M`, 'WAVING AT THE KERB'] },
    };
  }
  const t = Math.max(0, Math.ceil(fare.left));
  const late = fare.left < 0;
  return {
    objective: { title: late ? 'HUMAN TAXI · LATE' : `HUMAN TAXI · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, text: `Drive ${fare.name} to ${fare.drop.street}, ${fare.drop.district}` },
    marker: fare.drop.lane, blip: { ...fare.drop.lane, kind: 'fare', label: fare.drop.street },
    panel: { title: head, lines: [`METER $${meterOf(fare).toFixed(2)} · ${away(fare.drop)} M`, late ? `${fare.name} IS LATE · NO TIP · ${Math.ceil(HUMAN_TAXI.lateGrace + fare.left)} S TO WALK` : `${fare.name} · ${t} S FOR A TIP`], warn: t < 15 },
  };
}
