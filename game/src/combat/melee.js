// Fists: a right hook with a short wind-up. It lands at the peak of the swing on the nearest
// person in front of Andrei and at his height; a punched bystander staggers and runs, a punched
// officer is a felony. Putting someone down takes several punches, never one.
import { WEAPONS } from './weapons.js';
import { hitPerson } from './hit-reactions.js';

export const PUNCH = { duration: 0.38, landAt: 0.45, minFacing: 0.5, shove: 0.35 };

export function startPunch(p) {
  p.punch = 0.001;
  p.punchLanded = false;
}

export function stepPunch(sim, p, dt) {
  if (!(p.punch > 0)) return;
  p.punch += dt / PUNCH.duration;
  if (!p.punchLanded && p.punch >= PUNCH.landAt) {
    p.punchLanded = true;
    landPunch(sim, p);
  }
  if (p.punch >= 1) p.punch = 0;
}

function landPunch(sim, p) {
  const fx = Math.sin(p.heading);
  const fz = Math.cos(p.heading);
  let target = null;
  let group = null;
  let bestD = WEAPONS.fists.reach;
  for (const g of sim.shootables) {
    for (const ref of g.list) {
      if (ref === p || !g.canHit(ref) || Math.abs(ref.y - p.y) > 1.2) continue;
      const dx = ref.x - p.x;
      const dz = ref.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d >= bestD || d < 1e-3 || (dx * fx + dz * fz) / d < PUNCH.minFacing) continue;
      target = ref;
      group = g;
      bestD = d;
    }
  }
  if (!target) return;
  target.x += fx * PUNCH.shove;
  target.z += fz * PUNCH.shove;
  hitPerson(sim, target, group.kind, WEAPONS.fists.damage, 'body', fx, fz, true, 'punch');
  p.lastHit = { time: sim.state.time, part: 'body', killed: target.health <= 0, kind: group.kind };
}
