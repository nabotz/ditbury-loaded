// Andrei on foot: camera-relative movement with jog, sprint and walk speeds, quick turns, a jump,
// sidewalk curbs, and collision against every wall, fence, palm and parked car in the city. With
// a gun raised he walks, never sprints, and keeps facing where the camera looks (strafing).
import { groundHeight } from '../world/ground.js';

export const FOOT = {
  walk: 1.8, jog: 4.6, sprint: 7.6, aimWalk: 2.6, accel: 16, airAccel: 4, turnRate: 12,
  radius: 0.36, jumpSpeed: 4.8, gravity: 17, strideWalk: 0.9, strideRun: 1.35,
};

export function stepOnFoot(p, input, cameraYaw, world, dt) {
  const down = p.dying > 0;
  const ax = down ? 0 : input.axisX();
  const ay = down ? 0 : input.axisY();
  const len = Math.hypot(ax, ay);
  const aiming = p.aim.raised;
  // forward along the camera's heading, right is the camera's right
  const fx = Math.sin(cameraYaw);
  const fz = Math.cos(cameraYaw);
  let wx = 0;
  let wz = 0;
  if (len > 0) {
    wx = (fx * ay - fz * ax) / len;
    wz = (fz * ay + fx * ax) / len;
  }
  p.sprinting = len > 0 && !aiming && input.held('sprint') && p.stamina > 0.05;
  const target = len === 0 ? 0 : aiming ? FOOT.aimWalk : input.held('walk') ? FOOT.walk : p.sprinting ? FOOT.sprint : FOOT.jog;
  const accel = p.onGround ? FOOT.accel : FOOT.airAccel;
  const k = Math.min(1, accel * dt / Math.max(1, target));
  p.vx += (wx * target - p.vx) * k * 1.6;
  p.vz += (wz * target - p.vz) * k * 1.6;
  p.stamina = Math.max(0, Math.min(1, p.stamina + (p.sprinting ? -0.09 : 0.14) * dt));

  if (len > 0 || aiming) {
    const want = aiming ? cameraYaw : Math.atan2(wx, wz);
    let diff = want - p.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    p.heading += diff * Math.min(1, FOOT.turnRate * (aiming ? 2 : 1) * dt);
  }

  if (p.onGround && !down && input.tapped('jump')) {
    p.vy = FOOT.jumpSpeed;
    p.onGround = false;
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  const hit = world.collision.resolveCircle(p.x, p.z, FOOT.radius);
  if (hit) {
    p.x = hit.x;
    p.z = hit.z;
    const into = p.vx * hit.nx + p.vz * hit.nz;
    if (into < 0) { p.vx -= into * hit.nx; p.vz -= into * hit.nz; }
  }

  const floor = groundHeight(p.x, p.z);
  if (!p.onGround) {
    p.vy -= FOOT.gravity * dt;
    p.y += p.vy * dt;
    if (p.y <= floor) { p.y = floor; p.vy = 0; p.onGround = true; }
  } else {
    // step up a curb at once, step down it smoothly
    p.y = floor > p.y ? floor : Math.max(floor, p.y - 3 * dt);
  }

  p.speed = Math.hypot(p.vx, p.vz);
  p.gait = p.speed < 0.2 ? 0 : p.speed < FOOT.jog * 0.8 ? p.speed / FOOT.walk * 0.6 : 1 + Math.min(1, (p.speed - FOOT.walk) / (FOOT.sprint - FOOT.walk));
  p.gait = Math.min(2, p.gait);
  const stride = p.speed > FOOT.jog * 0.8 ? FOOT.strideRun : FOOT.strideWalk;
  p.phase += (p.speed / stride) * Math.PI * dt;
}
