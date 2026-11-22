// The Ditbury Police Department. The wanted level sets how many cruisers are out; each one routes
// through the street grid towards Andrei with its siren on, switches to a direct chase (and rams)
// once it has eyes on him, backs out when it gets stuck, and drops two officers when he stops.
// Officers run him down and cuff him if he stays put: that is a BOOKED card. When they are
// allowed to shoot (combat/police-gunfire.js) they stop further out and fight from cover. From
// three stars the cruisers work as a team (police-tactics.js, DPD_TACTICS): ramming, a PIT
// manoeuvre, boxing him in, spike strips at the roadblocks.
import { placeOnLane, steerTowards, speedControl, pursuitPoint } from './traffic.js';
import { officersOpenFire } from '../combat/police-gunfire.js';
import { assignTactics, tacticAim } from './police-tactics.js';
export { DPD_TACTICS } from './police-tactics.js';
import { nearestNode, nodePos, exitsFrom, laneRun, turnPath } from '../world/road-network.js';
import { buildHumanoid } from '../actors/humanoid-model.js';
import { COP_LOOK } from '../actors/cast-looks.js';
import { poseBody } from '../actors/body-animation.js';
import { doorPoint } from '../vehicles/enter-exit.js';
import { groundHeight } from '../world/ground.js';
import { emit } from '../core/game-state.js';

export const POLICE = {
  carsPerStar: [0, 2, 3, 4, 5, 6], spawnMin: 75, spawnMax: 150, cruise: 26, turnSpeed: 10,
  chaseRange: 65, sightOfficer: 45, closeSight: 16, deployDist: 15, gunfightDeploy: 26,
  officerRun: 6.2, arrestReach: 1.7, arrestTime: 1.8, giveUp: 340, officerHealth: 60,
};
const DOWNED = new Set(['knocked', 'down', 'out']);

export function createPolice(scene, rng) {
  return { scene, rng, units: [], officers: [], dispatch: 0, arrest: 0, sawCrime: false };
}

export function spawnPoliceUnit(police, fleet, focus, minDist = POLICE.spawnMin, maxDist = POLICE.spawnMax) {
  const spot = placeOnLane(police.rng, fleet, focus, null, minDist, maxDist);
  if (!spot) return null;
  const car = fleet.spawn('police', spot.x, spot.z, spot.heading);
  car.driver = 'police';
  car.siren = true;
  car.ai = { kind: 'police', mode: 'pursuit', route: [{ x: spot.run.to.x, z: spot.run.to.z }], node: spot.run.next, dir: spot.dir, stuck: 0, reverse: 0, deployed: false, offRoute: false };
  const v = 14;
  car.vx = Math.sin(spot.heading) * v;
  car.vz = Math.cos(spot.heading) * v;
  police.units.push(car);
  return car;
}

function bestExit(k, m, tx, tz, inDir) {
  let best = null;
  let bestD = Infinity;
  for (const d of exitsFrom(k, m)) {
    if (inDir && d.x === -inDir.x && d.z === -inDir.z) continue;
    const n = nodePos(k + d.x, m + d.z);
    const dd = Math.hypot(n.x - tx, n.z - tz);
    if (dd < bestD) { bestD = dd; best = d; }
  }
  return best ?? exitsFrom(k, m)[0];
}

// Back onto the grid after a direct chase: through the nearest crossing, out towards the target.
function rejoinGrid(car, ai, tx, tz) {
  const { k, m } = nearestNode(car.x, car.z);
  const dir = bestExit(k, m, tx, tz, null);
  const c = nodePos(k, m);
  const run = laneRun(k, m, dir, 1);
  ai.route = [{ x: c.x, z: c.z }, { x: run.from.x, z: run.from.z }, { x: run.to.x, z: run.to.z }];
  ai.node = run.next;
  ai.dir = dir;
  ai.offRoute = false;
}

function routeTowards(car, ai, tx, tz, cruise) {
  if (ai.offRoute || !ai.route.length) rejoinGrid(car, ai, tx, tz);
  while (ai.route.length && Math.hypot(ai.route[0].x - car.x, ai.route[0].z - car.z) < 4.5) ai.route.shift();
  while (ai.route.length < 3) {
    const { k, m } = ai.node;
    const out = bestExit(k, m, tx, tz, ai.dir);
    for (const p of turnPath(k, m, ai.dir, out, 1)) ai.route.push({ x: p.x, z: p.z, turn: out !== ai.dir });
    const run = laneRun(k, m, out, 1);
    ai.route.push({ x: run.to.x, z: run.to.z });
    ai.dir = out;
    ai.node = run.next;
  }
  const look = 6 + Math.abs(car.forward) * 0.5;
  const aim = pursuitPoint(car, ai.route, look);
  car.controls.steer = steerTowards(car, aim.x, aim.z, look);
  const turning = ai.route.slice(0, 4).some((w) => w.turn);
  speedControl(car, turning ? POLICE.turnSpeed : cruise);
}

function driveUnit(police, car, state, world, dt) {
  const p = state.player;
  const ai = car.ai;
  const dx = p.x - car.x;
  const dz = p.z - car.z;
  const dist = Math.hypot(dx, dz);
  ai.dist = dist;
  ai.los = dist < PURSUIT.sight[state.wanted.stars] && world.collision.raycast(car.x, car.z, p.x, p.z, 1.4) >= 0.999;
  const c = car.controls;
  if (ai.reverse > 0) {
    ai.reverse -= dt;
    c.throttle = 0; c.brake = 1; c.handbrake = false; c.steer = ai.reverseSteer;
    return;
  }
  if (ai.mode === 'leave') {
    car.siren = false;
    routeTowards(car, ai, ai.exit.x, ai.exit.z, 14);
  } else if (ai.los && dist < POLICE.chaseRange) {
    // eyes on him: aim where he is going and close in; at a standstill, stop beside him
    car.siren = true;
    const lead = Math.min(1.1, dist / 26);
    const tx = p.x + p.vx * lead;
    const tz = p.z + p.vz * lead;
    c.steer = steerTowards(car, tx, tz, Math.max(6, dist));
    const playerSpeed = Math.hypot(p.vx, p.vz);
    // a shooting war starts at pistol range; an arrest needs them right beside him
    const gunfight = p.mode === 'foot' && officersOpenFire(state);
    const stopHere = gunfight ? dist < POLICE.gunfightDeploy && playerSpeed < 8 : dist < POLICE.deployDist && playerSpeed < 3;
    speedControl(car, stopHere ? 0 : pursuitSpeed(police, car, state, dist, playerSpeed));
    // from three stars a cruiser may have a job (police-tactics.js): a PIT, or boxing him in
    const t = !stopHere && tacticAim(car, state);
    if (t) {
      c.steer = steerTowards(car, t.x, t.z, Math.max(6, Math.hypot(t.x - car.x, t.z - car.z)));
      speedControl(car, Math.min(car.spec.top * (t.capped ? PURSUIT.topShare[state.wanted.stars] : 1), t.speed));
    }
    ai.offRoute = true;
    if (stopHere && Math.abs(car.forward) < 1.2 && !ai.deployed) deployOfficers(police, car);
  } else {
    car.siren = true;
    // with eyes on him (any unit, or dispatch's fix after a fresh crime) they drive at him;
    // without, they go where he was last seen and search from there
    const w = state.wanted;
    const goal = w.seen ? p : (w.search ?? w.lastSeen);
    routeTowards(car, ai, goal.x, goal.z, POLICE.cruise);
  }
  // wedged against something: reverse out, wheel turned the other way
  const pushing = c.throttle > 0.4 && Math.abs(car.forward) < 0.8;
  ai.stuck = pushing ? ai.stuck + dt : Math.max(0, ai.stuck - dt);
  if (ai.stuck > 1.4) {
    ai.stuck = 0;
    ai.reverse = 1.2;
    ai.reverseSteer = police.rng.next() < 0.5 ? -1 : 1;
    ai.offRoute = true;
  }
}

// How hard a cruiser pushes in a chase. At one or two stars the DPD follows a car without
// touching it: it holds a gap, never uses more than half its top speed, and sees only 50 m,
// so a fast car can get away. From three stars the lead cruiser closes in and rams; the rest
// hold back and box him in at 75%, and every car looks 80 m out.
export const PURSUIT = { tail: [0, 25, 25, 14, 14, 14], topShare: [0, 0.5, 0.5, 0.75, 0.75, 0.75], sight: [80, 50, 50, 80, 80, 80] };

function pursuitSpeed(police, car, state, dist, playerSpeed) {
  const stars = state.wanted.stars;
  const flatOut = Math.min(car.spec.top, playerSpeed + dist * 0.55 + 5);
  if (state.player.mode !== 'car' || (stars >= 3 && police.lead === car)) return flatOut;
  const tail = PURSUIT.tail[stars];
  const want = dist < tail ? playerSpeed * (dist / tail) : playerSpeed + (dist - tail) * 0.5 + 3;
  return Math.min(car.spec.top * PURSUIT.topShare[stars], want);
}

// Both officers out of the car, one at each door (a roadblock's units deploy as they park).
export function deployOfficers(police, car) {
  car.ai.deployed = true;
  for (const side of [1, -1]) {
    const d = doorPoint(car, side);
    const body = buildHumanoid(COP_LOOK);
    police.scene.add(body.root);
    police.officers.push({
      body, car, side, x: d.x, z: d.z, y: groundHeight(d.x, d.z), heading: car.heading, mode: 'chase',
      phase: side, gait: 0, down: 0, vx: 0, vy: 0, vz: 0, timer: 0,
      health: POLICE.officerHealth, flinch: 0, crouch: 0, out: false,
    });
  }
}

function stepOfficer(police, o, state, world, fleet, dt) {
  const p = state.player;
  if (o.mode === 'out') return; // shot down: stays on the ground until the DPD leaves
  if (o.mode === 'knocked' || o.mode === 'down') {
    o.vy -= 18 * dt;
    o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt;
    o.down = Math.min(1, o.down + dt * 4);
    const floor = groundHeight(o.x, o.z);
    if (o.y <= floor) { o.y = floor; o.vx *= 0.5; o.vz *= 0.5; o.vy = 0; o.mode = o.out ? 'out' : 'down'; }
    if (o.mode === 'out') emit(state, 'officerDown', { x: o.x, z: o.z });
    o.timer -= dt;
    if (o.mode === 'down' && o.timer < 0) { o.mode = 'chase'; o.down = 0; }
    return;
  }
  for (const car of fleet.cars) {
    const sp = Math.hypot(car.vx, car.vz);
    if (sp < 3 || car.driver === 'police' || Math.abs(car.x - o.x) > 3.5 || Math.abs(car.z - o.z) > 3.5) continue;
    o.mode = 'knocked';
    o.vx = car.vx * 0.7; o.vz = car.vz * 0.7; o.vy = 2 + sp * 0.12; o.timer = 4;
    emit(state, 'officerHit', { byPlayer: car.driver === 'player', x: o.x, z: o.z });
    return;
  }
  if (o.mode === 'gunfight') return; // moved and fired by combat/police-gunfire.js
  const back = o.mode === 'return' || state.wanted.stars === 0;
  const goal = back && o.car ? doorPoint(o.car) : p;
  const dx = goal.x - o.x;
  const dz = goal.z - o.z;
  const dist = Math.hypot(dx, dz);
  const speed = back ? 4 : dist < 3 ? 2.2 : POLICE.officerRun;
  if (dist > 0.6) {
    o.heading = Math.atan2(dx, dz);
    o.x += (dx / dist) * speed * dt;
    o.z += (dz / dist) * speed * dt;
  }
  const hit = world.collision.resolveCircle(o.x, o.z, 0.34);
  if (hit) { o.x = hit.x; o.z = hit.z; }
  o.y += (groundHeight(o.x, o.z) - o.y) * Math.min(1, dt * 12);
  o.gait = dist > 0.6 ? (speed > 3 ? 1.7 : 0.9) : 0;
  o.phase += (speed / (speed > 3 ? 1.35 : 0.9)) * Math.PI * dt * (dist > 0.6 ? 1 : 0);
  o.handsUp = 0;
  if (back) {
    if (!o.car || dist < 1.2) o.mode = 'gone';
    return;
  }
  if (dist > 70 && o.car?.ai?.mode !== 'roadblock') o.mode = 'return'; // a roadblock's officers hold the line
  // close enough to cuff: only if Andrei is not getting away
  const slow = p.mode === 'foot' ? p.speed < 3.4 : p.mode === 'car' && Math.abs(p.car.forward) < 1.5;
  if (dist < POLICE.arrestReach && slow) police.arrest += dt / 2;
}

// Police for one step. Returns whether any unit or officer can see Andrei.
export function stepPolice(police, state, world, fleet, dt) {
  const w = state.wanted;
  const p = state.player;
  police.dispatch -= dt;
  const active = police.units.filter((u) => u.ai.mode === 'pursuit').length;
  // the lead: the pursuing cruiser nearest Andrei, the only one allowed to ram
  police.lead = null;
  let leadDist = Infinity;
  for (const u of police.units) {
    if (u.ai.mode === 'pursuit' && u.ai.los && u.ai.dist < leadDist) { leadDist = u.ai.dist; police.lead = u; }
  }
  assignTactics(police, state);
  if (police.dispatch <= 0) {
    police.dispatch = 0.8;
    if (active < POLICE.carsPerStar[w.stars]) spawnPoliceUnit(police, fleet, p);
  }
  for (let i = police.units.length - 1; i >= 0; i--) {
    const car = police.units[i];
    if (car.driver !== 'police') { police.units.splice(i, 1); continue; } // stolen or abandoned
    if (w.stars === 0 && car.ai.mode === 'pursuit') {
      car.ai.mode = 'leave';
      car.ai.exit = { x: car.x + (car.x - p.x) * 3, z: car.z + (car.z - p.z) * 3 };
      car.ai.offRoute = true;
    }
    if (car.ai.dist > POLICE.giveUp && (car.ai.mode === 'leave' || !car.ai.los)) {
      if (!police.officers.some((o) => o.car === car)) { fleet.remove(car); police.units.splice(i, 1); continue; }
    }
    if (car.ai.deployed && police.officers.every((o) => o.car !== car)) car.ai.deployed = false;
    if (car.ai.deployed && police.officers.every((o) => o.car !== car || o.mode === 'out')) {
      // both officers down: the cruiser is left empty in the street (and anyone can take it)
      car.driver = null;
      car.siren = false;
      car.ai = null;
      police.units.splice(i, 1);
      continue;
    }
    if (car.ai.deployed) { speedControl(car, 0); car.controls.steer = 0; car.ai.dist = Math.hypot(car.x - p.x, car.z - p.z); continue; }
    driveUnit(police, car, state, world, dt);
  }
  const arrestBefore = police.arrest;
  for (const o of police.officers) stepOfficer(police, o, state, world, fleet, dt);
  for (let i = police.officers.length - 1; i >= 0; i--) {
    const o = police.officers[i];
    if (o.mode === 'gone' || Math.hypot(o.x - p.x, o.z - p.z) > 180) { police.scene.remove(o.body.root); police.officers.splice(i, 1); }
  }
  if (police.arrest === arrestBefore) police.arrest = Math.max(0, police.arrest - dt);
  p.handsUp = p.mode === 'foot' && police.arrest > 0.25 ? Math.min(1, police.arrest * 1.5) : 0;
  if (police.arrest >= POLICE.arrestTime && w.stars > 0) {
    police.arrest = 0;
    emit(state, 'busted', { x: p.x, z: p.z });
  }
  // eyes on Andrei: a cruiser in sight range, an officer close by, or anyone right next to him
  let seen = false;
  for (const car of police.units) {
    if (car.ai.mode !== 'pursuit') continue;
    if (car.ai.dist < POLICE.closeSight || car.ai.los) { seen = true; break; }
  }
  if (!seen) {
    for (const o of police.officers) {
      if (DOWNED.has(o.mode)) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < POLICE.closeSight || (d < POLICE.sightOfficer && world.collision.raycast(o.x, o.z, p.x, p.z, 1.6) >= 0.999)) { seen = true; break; }
    }
  }
  return seen;
}

// Is a cruiser or officer near enough to have watched something at (x, z) happen?
export function policeWitness(police, world, x, z) {
  for (const car of police.units) {
    const d = Math.hypot(car.x - x, car.z - z);
    if (d < 25 || (d < 70 && world.collision.raycast(car.x, car.z, x, z, 1.4) >= 0.999)) return true;
  }
  return police.officers.some((o) => !DOWNED.has(o.mode) && Math.hypot(o.x - x, o.z - z) < 40);
}

export function dismissPolice(police, fleet) {
  for (const car of police.units) fleet.remove(car);
  for (const o of police.officers) police.scene.remove(o.body.root);
  police.units.length = 0;
  police.officers.length = 0;
  police.arrest = 0;
}

export function syncPolice(police, time) {
  for (const o of police.officers) {
    o.body.root.position.set(o.x, o.y, o.z);
    o.body.root.rotation.y = o.heading;
    const aiming = o.mode === 'gunfight' && !(o.duck > 0) ? 1 : 0;
    poseBody(o.body, { phase: o.phase, gait: o.gait, time, down: o.down, handsUp: 0, aim: aiming, crouch: o.crouch ?? 0, flinch: o.flinch ?? 0 });
  }
}
