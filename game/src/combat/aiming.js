// Aiming. The crosshair is the middle of the screen, so a shot goes from Andrei's gun to whatever
// the camera's centre ray meets first. Holding the right mouse button raises the gun: Andrei
// walks, faces where the camera looks, and the spread tightens. A target close to the crosshair
// is soft-locked and the shot goes to its chest. Spread widens when moving, more when running,
// and with every shot (bloom); the weapon panel prints the state in words.
import { currentWeapon } from './weapons.js';
import { castShot } from './ballistics.js';

export const AIM = {
  lockAimed: 7, lockHip: 3, lockRange: 48, // lock-on cone half-angles (degrees) and reach (m)
  aimed: 0.45, moving: 1.6, running: 2.5,   // spread multipliers
  muzzleHeight: 1.45, chest: 1.25,
};

export function createAim() {
  return { raised: false, x: 0, y: 0, z: 0, target: null, kind: null, spread: 0, mode: 'HIP FIRE' };
}

// The gun's muzzle: right hand, chest high, half a metre ahead of Andrei.
const mz = { x: 0, y: 0, z: 0 };
export function muzzle(p) {
  const fx = Math.sin(p.heading);
  const fz = Math.cos(p.heading);
  mz.x = p.x + fx * 0.5 - fz * 0.22;
  mz.y = p.y + AIM.muzzleHeight;
  mz.z = p.z + fz * 0.5 + fx * 0.22;
  return mz;
}

// `ray` is the camera's centre ray {ox, oy, oz, dx, dy, dz}, refreshed every rendered frame.
export function updateAim(sim, p, input, ray) {
  const aim = p.aim;
  const w = currentWeapon(p.arsenal);
  aim.raised = p.mode === 'foot' && !(p.dying > 0) && !w.melee && input.held('aim');
  const h = castShot(sim, ray.ox, ray.oy, ray.oz, ray.dx, ray.dy, ray.dz, 140, p);
  aim.x = h.x;
  aim.y = h.y;
  aim.z = h.z;
  aim.target = null;
  aim.kind = null;
  if (!w.melee) lockOn(sim, p, aim, ray, aim.raised ? AIM.lockAimed : AIM.lockHip);
  const moving = p.speed > 1.2;
  const mult = (aim.raised ? AIM.aimed : 1) * (p.sprinting ? AIM.running : moving ? AIM.moving : 1);
  aim.spread = w.melee ? 0 : w.spread * mult + p.arsenal.bloom;
  aim.mode = w.melee ? 'FISTS' : p.sprinting ? 'RUNNING' : aim.raised ? 'AIMED' : 'HIP FIRE';
}

// Soft lock: the standing person nearest the crosshair inside the cone, in reach, and in clear
// sight of the muzzle (a car or a wall in between breaks the lock).
function lockOn(sim, p, aim, ray, coneDeg) {
  const cosCone = Math.cos(coneDeg * Math.PI / 180);
  let best = cosCone;
  let pick = null;
  let pickGroup = null;
  for (const g of sim.shootables) {
    if (g.kind === 'player') continue;
    for (const ref of g.list) {
      if (!g.canHit(ref)) continue;
      if (Math.hypot(ref.x - p.x, ref.z - p.z) > AIM.lockRange) continue;
      const cy = ref.y + g.lift(ref) + Math.min(AIM.chest, g.height(ref) * 0.7);
      const vx = ref.x - ray.ox;
      const vy = cy - ray.oy;
      const vz = ref.z - ray.oz;
      const c = (vx * ray.dx + vy * ray.dy + vz * ray.dz) / Math.hypot(vx, vy, vz);
      if (c <= best) continue;
      best = c;
      pick = ref;
      pickGroup = g;
    }
  }
  if (!pick) return;
  // the chest if the muzzle can see it; over a car roof often only the head shows, so try that
  const base = pick.y + pickGroup.lift(pick);
  const m = muzzle(p);
  for (const cy of [base + Math.min(AIM.chest, pickGroup.height(pick) * 0.7), base + Math.min(pickGroup.height(pick) - 0.1, pickGroup.headAt(pick) + 0.13)]) {
    const dx = pick.x - m.x;
    const dy = cy - m.y;
    const dz = pick.z - m.z;
    const len = Math.hypot(dx, dy, dz);
    const h = castShot(sim, m.x, m.y, m.z, dx / len, dy / len, dz / len, len + 1, p);
    if (h.ref !== pick) continue;
    aim.x = pick.x;
    aim.y = cy;
    aim.z = pick.z;
    aim.target = pick;
    aim.kind = pickGroup.kind;
    return;
  }
}
