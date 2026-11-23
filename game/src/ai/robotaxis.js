// Glide robotaxis: HYPERFLOP's driverless cabs, always a fair share of Ditbury's traffic. They are
// mostly fine. Now and then one brakes hard for nothing (a phantom) or twitches across its lane (a
// swerve), and the roof sign says RECALCULATING while it thinks about it. On foot, E hails the
// nearest one: it stops, Andrei climbs in the back, and it drives him to wherever his phone says
// he is needed, charging by the kilometre; F on the way gets him out early. F at the kerb instead
// hijacks the cab, which reports itself at once (see vehicles/carjack.js). They also film every
// plate they pass (systems/hot-cars.js).
import { spawnTrafficCar, speedControl } from './traffic.js';
import { planRoute } from './route-planner.js';
import { doorPoint } from '../vehicles/enter-exit.js';
import { nearestNode, nodePos } from '../world/road-network.js';
import { groundHeight } from '../world/ground.js';
import { emit } from '../core/game-state.js';
import { ditburyOffline } from '../systems/ditburyos.js';

export const ROBOTAXI = {
  minCount: 7, hailReach: 9, hailSpeed: 12,
  phantomEvery: [14, 34], phantomFor: 1.3, swerveEvery: [9, 24], swerveFor: 0.7, swerveSteer: 0.45,
  flagFall: 4, perKm: 9, rideCruise: 15,
};

export const isRobotaxi = (car) => car.type === 'robotaxi';

export function createRobotaxis(rng) {
  return { rng, ride: null, clock: 0 };
}

// Phantom brakes and swerves, laid over what the traffic driver decided this step. A glitch
// only starts on an open stretch of road: inside a crossing it would jam the whole junction.
function inCrossing(car) {
  const n = nearestNode(car.x, car.z);
  const c = nodePos(n.k, n.m);
  return Math.abs(car.x - c.x) < 16 && Math.abs(car.z - c.z) < 16;
}

function glitch(car, rng, dt) {
  const gl = (car.glide ??= {
    phantom: rng.range(...ROBOTAXI.phantomEvery), swerve: rng.range(...ROBOTAXI.swerveEvery), glitch: 0, kind: null, side: 1,
  });
  gl.phantom -= dt;
  gl.swerve -= dt;
  if (gl.glitch > 0) {
    gl.glitch -= dt;
    const c = car.controls;
    if (gl.kind === 'phantom') { c.throttle = 0; c.brake = 1; } else c.steer = Math.max(-1, Math.min(1, c.steer + gl.side * ROBOTAXI.swerveSteer));
    return;
  }
  if ((gl.phantom <= 0 || gl.swerve <= 0) && inCrossing(car)) return;
  if (gl.phantom <= 0) {
    Object.assign(gl, { kind: 'phantom', glitch: ROBOTAXI.phantomFor, phantom: rng.range(...ROBOTAXI.phantomEvery) });
  } else if (gl.swerve <= 0 && Math.abs(car.forward) > 6) {
    Object.assign(gl, { kind: 'swerve', glitch: ROBOTAXI.swerveFor, swerve: rng.range(...ROBOTAXI.swerveEvery), side: rng.sign() });
  }
}

function hail(sim, rt) {
  const p = sim.state.player;
  let best = null;
  let bestD = ROBOTAXI.hailReach;
  for (const car of sim.traffic.drivers) {
    if (!isRobotaxi(car) || Math.hypot(car.vx, car.vz) > ROBOTAXI.hailSpeed) continue;
    const d = Math.hypot(car.x - p.x, car.z - p.z);
    if (d < bestD) { bestD = d; best = car; }
  }
  if (!best) return;
  rt.ride = { car: best, stage: 'pulling over', meters: 0, fare: ROBOTAXI.flagFall, dest: sim.rideDestination() };
  emit(sim.state, 'rideHailed', { car: best });
}

function board(sim, ride) {
  const p = sim.state.player;
  const car = ride.car;
  Object.assign(p, { mode: 'passenger', car, vx: 0, vz: 0 });
  car.ai.goal = ride.dest;
  car.ai.route = planRoute(car, ride.dest);
  car.ai.cruise = ROBOTAXI.rideCruise;
  ride.stage = 'riding';
  emit(sim.state, 'rideStart', { dest: ride.dest.name });
}

// Out of the back seat on the kerb side, paying for the distance so far.
function alight(sim, rt) {
  const { state } = sim;
  const p = state.player;
  const ride = rt.ride;
  const car = ride.car;
  const kerb = doorPoint(car, -1);
  Object.assign(p, { mode: 'foot', car: null, x: kerb.x, z: kerb.z, y: groundHeight(kerb.x, kerb.z), vx: 0, vz: 0, heading: car.heading });
  const fare = Math.min(state.money, Math.round(ride.fare * 100) / 100);
  state.money -= fare;
  if (car.ai) { car.ai.goal = null; car.ai.arrived = false; car.ai.cruise = 13; }
  rt.ride = null;
  emit(state, 'rideEnd', { fare, arrived: ride.stage === 'arrived' });
}

function stepRide(sim, rt, input, dt) {
  const p = sim.state.player;
  const ride = rt.ride;
  const car = ride.car;
  if (car.driver !== 'ai' || !car.ai || (ride.stage === 'riding' && p.mode !== 'passenger')) {
    // the cab was taken over, or Andrei was pulled out by a BOOKED or FLATLINED card
    if (p.mode === 'passenger') Object.assign(p, { mode: 'foot', car: null });
    rt.ride = null;
    return;
  }
  if (ride.stage === 'pulling over') {
    Object.assign(car.controls, { throttle: 0, brake: 1 });
    // once he is aboard the ride is under way: the walk-away check below is for the kerb only
    // (run after boarding it saw a passenger, dropped the ride and left him stuck in the back)
    if (Math.abs(car.forward) < 0.6) { board(sim, ride); return; }
    if (Math.hypot(car.x - p.x, car.z - p.z) > 25 || p.mode !== 'foot') rt.ride = null;
    return;
  }
  ride.meters += Math.abs(car.forward) * dt;
  ride.fare = ROBOTAXI.flagFall + (ride.meters / 1000) * ROBOTAXI.perKm;
  p.x = car.x;
  p.y = car.y;
  p.z = car.z;
  p.heading = car.heading;
  p.speed = car.forward;
  p.vx = car.vx;
  p.vz = car.vz;
  if (car.ai.arrived) ride.stage = 'arrived';
  const wantsOut = input.tapped('enterExit');
  if (wantsOut) ride.stage = ride.stage === 'arrived' ? 'arrived' : 'stopping';
  if (ride.stage === 'stopping') Object.assign(car.controls, { throttle: 0, brake: 1 });
  if ((ride.stage === 'arrived' || ride.stage === 'stopping') && Math.abs(car.forward) < 0.8) alight(sim, rt);
}

// One step: keep the cabs on the streets, let them glitch, and run Andrei's ride.
export function stepRobotaxis(sim, input, dt) {
  const { state, traffic, fleet } = sim;
  const rt = sim.robotaxis;
  // with DitburyOS switched off no new Glide comes out, and the ones on the street stop dead
  const offline = ditburyOffline(state.story);
  rt.clock += dt;
  if (rt.clock > 1 && !offline) {
    rt.clock = 0;
    let n = 0;
    for (const car of traffic.drivers) if (isRobotaxi(car)) n++;
    if (n < ROBOTAXI.minCount) spawnTrafficCar(traffic, fleet, state.player, undefined, 'robotaxi');
  }
  for (const car of traffic.drivers) {
    if (!isRobotaxi(car) || car.driver !== 'ai' || car.ai?.kind !== 'traffic') continue;
    if (offline) stall(car, rt.rng);
    else glitch(car, rt.rng, dt);
  }
  if (rt.ride) stepRide(sim, rt, input, dt);
  else if (!offline && state.player.mode === 'foot' && !state.story.retry && !sim.activities.claimsE && input.tapped('interact')) hail(sim, rt);
}

// No DitburyOS, no driving: brake to a stop and stay there (holding the brake at a standstill
// would be reverse), RECALCULATING on the roof, forever.
function stall(car, rng) {
  glitch(car, rng, 0);
  Object.assign(car.glide, { kind: 'stall', glitch: 1 });
  car.controls.steer = 0;
  speedControl(car, 0);
}

// What the HUD shows of a ride: the meter and where it is going.
export function rideView(rt) {
  const ride = rt.ride;
  if (!ride || ride.stage === 'pulling over') return ride ? { line: 'GLIDE ROBOTAXI · PULLING OVER' } : null;
  return { line: `GLIDE RIDE · $${ride.fare.toFixed(2)} · ${ride.dest.name}`, stage: ride.stage };
}
