// Ditbury's pedestrians: they stroll the sidewalks around each block, cross at the zebras, stop to
// look at their phones, scatter from crashes, carjackings and chases, and get knocked flat by
// cars (no blood: they fall over, groan, and either get up and run or stay down).
import { buildHumanoid } from '../actors/humanoid-model.js';
import { randomLook } from '../actors/passer-by-looks.js';
import { poseBody } from '../actors/body-animation.js';
import { BLOCKS, BLOCK_HALF, blockCentre, blockAt } from '../world/road-network.js';
import { groundHeight } from '../world/ground.js';
import { emit } from '../core/game-state.js';

export const CROWD = { count: 72, spawnMin: 45, spawnMax: 150, despawn: 200, walk: 1.45, run: 5.6, loop: BLOCK_HALF - 2 };

const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; // clockwise seen from above: NW, NE, SE, SW

function cornerPoint(i, j, c, off) {
  return { x: blockCentre(i) + corners[c][0] * off, z: blockCentre(j) + corners[c][1] * off };
}

export function createCrowd(scene, rng) {
  return { scene, rng, peds: [], clock: 0 };
}

function placePed(ped, rng, focus, minDist = CROWD.spawnMin) {
  for (let tries = 0; tries < 30; tries++) {
    const i = rng.int(0, BLOCKS - 1);
    const j = rng.int(0, BLOCKS - 1);
    const c = rng.int(0, 3);
    const off = CROWD.loop + rng.range(-1.2, 1.2);
    const a = cornerPoint(i, j, c, off);
    const b = cornerPoint(i, j, (c + 1) % 4, off);
    const t = rng.next();
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const d = Math.hypot(x - focus.x, z - focus.z);
    if (d < minDist || d > CROWD.spawnMax) continue;
    Object.assign(ped, {
      x, z, y: groundHeight(x, z), i, j, corner: (c + 1) % 4, dirStep: 1, off,
      mode: 'walk', timer: rng.range(4, 20), health: 100, down: 0, vx: 0, vy: 0, vz: 0,
      speed: CROWD.walk * rng.range(0.85, 1.15), phase: rng.range(0, 6), gait: 0.8,
    });
    if (rng.next() < 0.5) { ped.dirStep = -1; ped.corner = c; }
    ped.target = cornerPoint(ped.i, ped.j, ped.corner, ped.off);
    ped.heading = Math.atan2(ped.target.x - x, ped.target.z - z);
    return true;
  }
  return false;
}

export function spawnPedestrian(crowd, focus, minDist) {
  const body = buildHumanoid(randomLook(crowd.rng));
  crowd.scene.add(body.root);
  const ped = { body, mode: 'gone' };
  if (!placePed(ped, crowd.rng, focus, minDist)) { crowd.scene.remove(body.root); return null; }
  crowd.peds.push(ped);
  return ped;
}

// A person thrown out of a car (carjacking) or put down anywhere: starts in `mode`.
export function addPersonAt(crowd, x, z, heading, mode, look) {
  const body = buildHumanoid(look ?? randomLook(crowd.rng));
  crowd.scene.add(body.root);
  const ped = {
    body, x, z, y: groundHeight(x, z), heading, mode, timer: 1.2, health: 100, down: 0, vx: 0, vy: 0, vz: 0,
    speed: 0, phase: 0, gait: 0, i: 0, j: 0, corner: 0, dirStep: 1, off: CROWD.loop, target: { x, z },
  };
  crowd.peds.push(ped);
  return ped;
}

// Takes a person out of the city for good (a mission's passenger getting into a car, say).
export function removePerson(crowd, ped) {
  const i = crowd.peds.indexOf(ped);
  if (i >= 0) crowd.peds.splice(i, 1);
  crowd.scene.remove(ped.body.root);
}

// At a corner: walk on round the block, or cross the street to the neighbouring block.
function nextTarget(ped, rng) {
  if (rng.next() < 0.3) {
    const [cx, cz] = corners[ped.corner];
    const across = rng.next() < 0.5 ? [cx, 0] : [0, cz];
    const ni = ped.i + across[0];
    const nj = ped.j + across[1];
    if (ni >= 0 && nj >= 0 && ni < BLOCKS && nj < BLOCKS) {
      ped.i = ni;
      ped.j = nj;
      const flip = [cx * (across[0] ? -1 : 1), cz * (across[1] ? -1 : 1)];
      ped.corner = corners.findIndex(([a, b]) => a === flip[0] && b === flip[1]);
      ped.target = cornerPoint(ped.i, ped.j, ped.corner, ped.off);
      return;
    }
  }
  ped.corner = (ped.corner + ped.dirStep + 4) % 4;
  ped.target = cornerPoint(ped.i, ped.j, ped.corner, ped.off);
}

// After a scare: back to the nearest sidewalk loop.
function rejoinSidewalk(ped) {
  const b = blockAt(ped.x, ped.z);
  const i = b ? b.i : Math.max(0, Math.min(BLOCKS - 1, Math.floor((ped.x + BLOCKS * 48) / 96)));
  const j = b ? b.j : Math.max(0, Math.min(BLOCKS - 1, Math.floor((ped.z + BLOCKS * 48) / 96)));
  ped.i = i;
  ped.j = j;
  let best = 0;
  let bestD = Infinity;
  for (let c = 0; c < 4; c++) {
    const p = cornerPoint(i, j, c, ped.off);
    const d = Math.hypot(p.x - ped.x, p.z - ped.z);
    if (d < bestD) { bestD = d; best = c; }
  }
  ped.corner = best;
  ped.target = cornerPoint(i, j, best, ped.off);
}

export function scarePeople(crowd, x, z, radius, seconds) {
  for (const ped of crowd.peds) {
    if (ped.mode !== 'walk' && ped.mode !== 'idle' && ped.mode !== 'flee') continue;
    if (Math.hypot(ped.x - x, ped.z - z) > radius) continue;
    ped.mode = 'flee';
    ped.threat = { x, z };
    ped.timer = Math.max(ped.timer, seconds * (0.7 + 0.6 * crowd.rng.next()));
  }
}

const hitByCar = (ped, car) => {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const dx = ped.x - car.x;
  const dz = ped.z - car.z;
  return Math.abs(dx * fx + dz * fz) < car.spec.length / 2 + 0.3 && Math.abs(dx * -fz + dz * fx) < car.spec.width / 2 + 0.3;
};

function moveTowards(ped, tx, tz, speed, dt, world) {
  const dx = tx - ped.x;
  const dz = tz - ped.z;
  const d = Math.hypot(dx, dz);
  if (d > 1e-3) {
    const want = Math.atan2(dx, dz);
    let diff = Math.atan2(Math.sin(want - ped.heading), Math.cos(want - ped.heading));
    ped.heading += diff * Math.min(1, dt * 8);
    ped.x += Math.sin(ped.heading) * speed * dt;
    ped.z += Math.cos(ped.heading) * speed * dt;
  }
  const hit = world.collision.resolveCircle(ped.x, ped.z, 0.32);
  if (hit) { ped.x = hit.x; ped.z = hit.z; }
  ped.y += (groundHeight(ped.x, ped.z) - ped.y) * Math.min(1, dt * 12);
  ped.phase += (speed / (speed > 3 ? 1.35 : 0.9)) * Math.PI * dt;
  ped.gait = speed < 0.1 ? 0 : speed < 3 ? speed / 1.8 * 0.75 : 1 + Math.min(1, (speed - 1.8) / 5.8);
  return d;
}

export function stepCrowd(crowd, state, world, fleet, dt) {
  const rng = crowd.rng;
  for (const ped of crowd.peds) {
    if (ped.mode === 'gone') continue;
    if (ped.mode === 'walk' || ped.mode === 'idle' || ped.mode === 'flee') {
      for (const car of fleet.cars) {
        const sp = Math.hypot(car.vx, car.vz);
        if (sp < 2.5 || Math.abs(car.x - ped.x) > 4 || Math.abs(car.z - ped.z) > 4 || !hitByCar(ped, car)) continue;
        knockDown(ped, car, sp, rng);
        emit(state, 'pedHit', { ped, car, speed: sp, x: ped.x, z: ped.z, byPlayer: car.driver === 'player' });
        scarePeople(crowd, ped.x, ped.z, 22, 8);
        break;
      }
    }
    switch (ped.mode) {
      case 'walk': {
        const d = moveTowards(ped, ped.target.x, ped.target.z, ped.speed, dt, world);
        if (d < 0.7) nextTarget(ped, rng);
        ped.timer -= dt;
        if (ped.timer < 0) { ped.mode = 'idle'; ped.timer = rng.range(2, 6); }
        break;
      }
      case 'idle':
        moveTowards(ped, ped.x, ped.z, 0, dt, world);
        ped.timer -= dt;
        if (ped.timer < 0) { ped.mode = 'walk'; ped.timer = rng.range(8, 25); }
        break;
      case 'flee': {
        const t = ped.threat ?? { x: ped.x - 1, z: ped.z };
        const ax = ped.x - t.x;
        const az = ped.z - t.z;
        const len = Math.hypot(ax, az) || 1;
        moveTowards(ped, ped.x + (ax / len) * 10, ped.z + (az / len) * 10, CROWD.run, dt, world);
        ped.timer -= dt;
        if (ped.timer < 0) { ped.mode = 'walk'; ped.timer = rng.range(6, 20); rejoinSidewalk(ped); }
        break;
      }
      case 'knocked': {
        ped.vy -= 18 * dt;
        ped.x += ped.vx * dt;
        ped.z += ped.vz * dt;
        ped.y += ped.vy * dt;
        ped.down = Math.min(1, ped.down + dt * 4);
        const hit = world.collision.resolveCircle(ped.x, ped.z, 0.3);
        if (hit) { ped.x = hit.x; ped.z = hit.z; ped.vx *= -0.3; ped.vz *= -0.3; }
        const floor = groundHeight(ped.x, ped.z);
        if (ped.y <= floor) {
          ped.y = floor;
          ped.vx *= 0.5; ped.vz *= 0.5; ped.vy = 0;
          if (Math.hypot(ped.vx, ped.vz) < 0.6) { ped.mode = ped.health > 0 ? 'down' : 'out'; ped.timer = rng.range(2.5, 4.5); }
        }
        ped.gait = 0;
        break;
      }
      case 'down':
        ped.timer -= dt;
        if (ped.timer < 0) { ped.mode = 'getup'; ped.timer = 0.9; }
        break;
      case 'getup':
        ped.down = Math.max(0, ped.down - dt * 1.3);
        ped.timer -= dt;
        if (ped.timer < 0) { ped.down = 0; ped.mode = 'flee'; ped.timer = rng.range(5, 9); ped.threat ??= { x: ped.x - 1, z: ped.z }; }
        break;
      default:
        break;
    }
  }
  crowd.clock += dt;
  if (crowd.clock < 0.5) return;
  crowd.clock = 0;
  const focus = state.player;
  let alive = 0;
  for (const ped of crowd.peds) {
    if (ped.mode === 'gone') continue;
    alive++;
    if (!ped.mission && Math.hypot(ped.x - focus.x, ped.z - focus.z) > CROWD.despawn) {
      if (!placePed(ped, rng, focus)) ped.mode = 'gone';
    }
  }
  if (alive < CROWD.count) spawnPedestrian(crowd, focus);
}

export function knockDown(ped, car, speed, rng) {
  const away = Math.atan2(ped.x - car.x, ped.z - car.z);
  ped.mode = 'knocked';
  ped.vx = car.vx * 0.75 + Math.sin(away) * 2;
  ped.vz = car.vz * 0.75 + Math.cos(away) * 2;
  ped.vy = 2 + speed * 0.14;
  ped.health -= speed * 5.5;
  ped.heading = Math.atan2(-car.vx, -car.vz) + rng.range(-0.4, 0.4);
  ped.threat = { x: car.x, z: car.z };
  car.vx *= 0.93;
  car.vz *= 0.93;
}

export function syncCrowd(crowd, time, focus) {
  for (const ped of crowd.peds) {
    const show = ped.mode !== 'gone' && Math.abs(ped.x - focus.x) < 170 && Math.abs(ped.z - focus.z) < 170;
    ped.body.root.visible = show;
    if (!show) continue;
    ped.body.root.position.set(ped.x, ped.y, ped.z);
    ped.body.root.rotation.y = ped.heading;
    poseBody(ped.body, { phase: ped.phase, gait: ped.gait, time, down: ped.down, airborne: ped.mode === 'knocked' && ped.y > 0.5, handsUp: ped.handsUp ?? 0, flinch: ped.flinch ?? 0 });
  }
}
