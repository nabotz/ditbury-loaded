// MADDOX SECURE: Preston Maddox's private guards at the DitburyOS launch, and Preston himself.
// The guards stand their posts round the stage with their Wasp SMGs down until Andrei starts
// something (a shot nearby, a hit on one of them, or Preston pointing him out); then they fight
// the way the DPD does (combat/police-gunfire.js): behind the black vans, short bursts, ducking,
// one in three swinging wide to flank. Their jammer keeps the crowd's phones off the network, so
// nobody calls the DPD while it lasts. Preston gives his keynote at the podium, and when the
// shooting starts he runs off the back of the stage, wades out to his tender and is driven to
// his yacht GOLDEN PARACHUTE. He is wearing a Kevlite vest under the fleece. Of course he is.
import { buildHumanoid } from '../actors/humanoid-model.js';
import { GUARD_LOOK, MADDOX_LOOK } from '../actors/cast-looks.js';
import { poseBody } from '../actors/body-animation.js';
import { gunfightSide, joinGunfight, stepGunfighter } from '../combat/police-gunfire.js';
import { steerTowards, speedControl } from './traffic.js';
import { groundHeight } from '../world/ground.js';
import { emit } from '../core/game-state.js';

export const SECURITY = {
  guardHealth: 60, guardDamage: 6, sloppy: 1.15, hearShots: 70, spotRange: 12, maddoxRun: 4.6, tenderCruise: 17,
  boardReach: 1.6, unflinching: 1e9, escortRun: 5.2,
};
// What each post does when it kicks off: the stage corners and the right van hold cover, the
// two beside the deck escort Preston to his boat first, the left van swings out to flank.
const ROLES = ['cover', 'cover', 'escort', 'escort', 'flank', 'cover'];
const DOWN = new Set(['knocked', 'out']);

export function createSecurity(scene, rng) {
  return {
    scene, rng, guards: [], vips: [], alerted: false, tender: null, route: [], jammer: false,
    side: gunfightSide(rng, 'guard', 'guard', 'Shot by MADDOX SECURE', SECURITY.guardDamage, SECURITY.sloppy),
  };
}

// The guards at their posts, facing the crowd (`face` is a point they look towards). `rally`
// holds the points beside the stage where the escorts come back round to fight.
export function postGuards(security, posts, face, rally) {
  security.rally = rally;
  posts.forEach((post, i) => {
    const body = buildHumanoid(GUARD_LOOK);
    security.scene.add(body.root);
    security.guards.push({
      body, id: i + 1, x: post.x, z: post.z, y: groundHeight(post.x, post.z), heading: Math.atan2(face.x - post.x, face.z - post.z),
      side: post.side, mode: 'post', health: SECURITY.guardHealth, flinch: 0, crouch: 0, phase: i, gait: 0, down: 0, vx: 0, vy: 0, vz: 0,
    });
  });
}

// Preston where the job wants him: `at` and `heading`, `floor(x, z)` the height he stands on
// along his way out, `exit` the points of his run, and optionally a `tender` (a boat that takes
// him away along `route`); without one he simply goes inside at the end of his run.
export function placeMaddox(security, { at, heading = Math.PI, floor, exit, tender = null, route = [] }) {
  const body = buildHumanoid(MADDOX_LOOK);
  security.scene.add(body.root);
  security.vips.push({
    body, x: at.x, z: at.z, y: floor(at.x, at.z), heading, mode: 'keynote', exit: exit.slice(), floor,
    health: SECURITY.unflinching, flinch: 0, phase: 0, gait: 0, down: 0, wave: 0,
  });
  security.tender = tender;
  security.route = route.slice();
  if (tender) tender.driver = 'mission'; // locked and crewed: nobody takes Preston's boat
}

export const maddoxOf = (security) => security.vips[0] ?? null;
export const guardsUp = (security) => security.guards.filter((g) => !DOWN.has(g.mode)).length;

// Something kicked off: every guard draws, Preston runs.
export function alertSecurity(sim, reason) {
  const sec = sim.security;
  if (sec.alerted) return;
  sec.alerted = true;
  const vip = maddoxOf(sec);
  sec.guards.forEach((g, i) => {
    if (g.mode !== 'post') return;
    const role = ROLES[i % ROLES.length];
    if (role === 'escort' && vip) g.mode = 'escort';
    else joinGunfight(g, role === 'escort' ? 'cover' : role, sec.rng);
  });
  if (vip && vip.mode === 'keynote') vip.mode = 'flee';
  emit(sim.state, 'securityAlert', { reason });
}

// What sets them off this step: Andrei's gunfire within earshot, or a hit on one of them.
function watchForTrouble(sim, sec) {
  const near = (x, z, r) => sec.guards.some((g) => Math.hypot(g.x - x, g.z - z) < r);
  for (const e of sim.state.events) {
    if (e.type === 'gunshot' && e.byPlayer && near(e.x, e.z, SECURITY.hearShots)) return alertSecurity(sim, 'shots');
    if (e.type === 'personHit' && e.byPlayer && (e.kind === 'guard' || e.kind === 'vip')) return alertSecurity(sim, 'hit');
  }
  const p = sim.state.player;
  if (p.mode === 'foot' && p.aim.raised && near(p.x, p.z, SECURITY.spotRange)) alertSecurity(sim, 'gun');
}

export function stepSecurity(sim, dt) {
  const sec = sim.security;
  if (!sec.guards.length && !sec.vips.length) return;
  sec.jammer = guardsUp(sec) > 0; // a no-phone event, for as long as anyone is left to run the jammer
  if (!sec.alerted) watchForTrouble(sim, sec);
  const p = sim.state.player;
  for (const g of sec.guards) {
    if (g.flinch > 0) g.flinch -= dt;
    if (fallOver(sim, g, dt)) continue;
    if (g.mode === 'post') {
      g.gait = 0;
      g.phase += dt;
      g.y += (groundHeight(g.x, g.z) - g.y) * Math.min(1, dt * 12);
    } else if (g.mode === 'escort') {
      escortMaddox(sim, sec, g, dt);
    } else if (g.mode === 'gunfight' && !(p.dying > 0)) {
      stepGunfighter(sim, g, dt, sec.side);
    }
  }
  const vip = maddoxOf(sec);
  if (vip) stepMaddox(sim, sec, vip, dt);
}

// Beside Preston, between him and Andrei, until he is in his boat; then back round the side of
// the stage to the fight.
function escortMaddox(sim, sec, g, dt) {
  const vip = maddoxOf(sec);
  if (!vip || vip.mode !== 'flee') {
    joinGunfight(g, 'cover', sec.rng);
    const r = sec.rally?.[g.side > 0 ? 0 : 1];
    if (r) g.detour = { x: r.x, z: r.z, t: 10 };
    return;
  }
  const p = sim.state.player;
  const ax = p.x - vip.x;
  const az = p.z - vip.z;
  const len = Math.hypot(ax, az) || 1;
  const tx = vip.x + (ax / len) * 1.8 + (-az / len) * g.side * 1.2;
  const tz = vip.z + (az / len) * 1.8 + (ax / len) * g.side * 1.2;
  const dx = tx - g.x;
  const dz = tz - g.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.3) {
    const step = Math.min(d, SECURITY.escortRun * dt);
    g.x += (dx / d) * step;
    g.z += (dz / d) * step;
    g.heading = Math.atan2(dx, dz);
    const hit = sim.world.collision.resolveCircle(g.x, g.z, 0.36);
    if (hit) { g.x = hit.x; g.z = hit.z; }
  }
  g.y += (Math.max(groundHeight(g.x, g.z), -0.9) - g.y) * Math.min(1, dt * 12);
  g.gait = d > 0.3 ? 1.8 : 0;
  g.phase += (SECURITY.escortRun / 1.35) * Math.PI * dt * (d > 0.3 ? 1 : 0);
}

// Knocked flat by a bullet or a car; a guard on the ground stays there.
function fallOver(sim, g, dt) {
  if (g.mode === 'out') return true;
  if (g.mode !== 'knocked') {
    for (const car of sim.fleet.cars) {
      const sp = Math.hypot(car.vx, car.vz);
      if (sp < 3 || car.spec.boat || Math.abs(car.x - g.x) > 3 || Math.abs(car.z - g.z) > 3) continue;
      g.health = 0;
      g.mode = 'knocked';
      g.out = true;
      g.vx = car.vx * 0.7; g.vz = car.vz * 0.7; g.vy = 2 + sp * 0.12;
      emit(sim.state, 'personHit', { kind: 'guard', part: 'body', killed: true, byPlayer: car.driver === 'player', how: 'car', damage: 100, who: g, x: g.x, z: g.z });
      break;
    }
    if (g.mode !== 'knocked') return false;
  }
  g.vy -= 18 * dt;
  g.x += g.vx * dt; g.z += g.vz * dt; g.y += g.vy * dt;
  g.down = Math.min(1, g.down + dt * 4);
  g.crouch = 0;
  const floor = groundHeight(g.x, g.z);
  if (g.y <= floor) {
    g.y = floor;
    g.vx = g.vz = g.vy = 0;
    g.mode = 'out';
    emit(sim.state, 'guardDown', { x: g.x, z: g.z });
  }
  return true;
}

// Preston: keynote, then the run to the boat, then a ride out to the yacht standing in the stern.
function stepMaddox(sim, sec, vip, dt) {
  if (vip.flinch > 0) vip.flinch -= dt;
  const boat = sec.tender;
  if (vip.mode === 'keynote') {
    vip.wave += dt;
    vip.gait = 0;
    return;
  }
  if (vip.mode === 'flee') {
    const next = vip.exit[0];
    if (!next) { vip.mode = boat ? 'boat' : 'aboard'; return; }
    const dx = next.x - vip.x;
    const dz = next.z - vip.z;
    const d = Math.hypot(dx, dz);
    if (d < SECURITY.boardReach) { vip.exit.shift(); return; }
    const step = Math.min(d, SECURITY.maddoxRun * dt);
    vip.x += (dx / d) * step;
    vip.z += (dz / d) * step;
    vip.heading = Math.atan2(dx, dz);
    vip.y += (vip.floor(vip.x, vip.z) - vip.y) * Math.min(1, dt * 10);
    vip.gait = 1.8;
    vip.phase += (SECURITY.maddoxRun / 1.35) * Math.PI * dt;
    return;
  }
  if (vip.mode === 'boat' && boat) {
    // his skipper takes the tender out round the marina to GOLDEN PARACHUTE
    const wp = sec.route[0];
    if (wp && Math.hypot(wp.x - boat.x, wp.z - boat.z) < 9) sec.route.shift();
    const goal = sec.route[0];
    if (goal) {
      boat.controls.steer = steerTowards(boat, goal.x, goal.z, 14);
      speedControl(boat, sec.route.length === 1 ? 8 : SECURITY.tenderCruise);
    } else {
      speedControl(boat, 0);
      boat.controls.steer = 0;
      if (Math.abs(boat.forward) < 0.5) vip.mode = 'aboard';
    }
    const fx = Math.sin(boat.heading);
    const fz = Math.cos(boat.heading);
    vip.x = boat.x - fx * 1.6;
    vip.z = boat.z - fz * 1.6;
    vip.y = boat.y + 0.45;
    vip.heading = boat.heading + Math.PI; // looking back at the beach, of course
    vip.gait = 0;
  }
}

export const maddoxGone = (security) => maddoxOf(security)?.mode === 'aboard';
export const maddoxRunning = (security) => ['flee', 'boat'].includes(maddoxOf(security)?.mode);

export function dismissSecurity(security) {
  for (const g of security.guards) security.scene.remove(g.body.root);
  for (const v of security.vips) security.scene.remove(v.body.root);
  security.guards.length = 0;
  security.vips.length = 0;
  security.alerted = false;
  security.tender = null;
  security.route.length = 0;
  security.jammer = false;
}

export function syncSecurity(security, time) {
  for (const g of security.guards) {
    g.body.root.position.set(g.x, g.y, g.z);
    g.body.root.rotation.y = g.heading;
    const aim = g.mode === 'gunfight' && !(g.duck > 0) ? 1 : 0;
    poseBody(g.body, { phase: g.phase, gait: g.gait, time, down: g.down, aim, twoHanded: true, crouch: g.crouch ?? 0, flinch: g.flinch ?? 0 });
  }
  for (const v of security.vips) {
    v.body.root.visible = v.mode !== 'aboard';
    v.body.root.position.set(v.x, v.y, v.z);
    v.body.root.rotation.y = v.heading;
    // at the podium he works the crowd with both hands; on the boat he waves goodbye
    const keynote = v.mode === 'keynote' ? 0.35 + 0.3 * Math.max(0, Math.sin(v.wave * 1.7)) : 0;
    poseBody(v.body, { phase: v.phase, gait: v.gait, time, down: 0, handsUp: v.mode === 'boat' ? 0.8 : keynote, flinch: v.flinch ?? 0 });
  }
}
