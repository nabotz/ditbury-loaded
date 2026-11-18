// Andrei, the player: a former rideshare driver (rated 4.99) who lost the job to HYPERFLOP's
// robotaxis. This module owns his body in the scene and keeps it in step with the state: the
// walk, the punch, the gun raised while aiming or just after a shot, a flinch, the fall.
import { buildHumanoid, ANDREI_LOOK } from '../actors/humanoid-model.js';
import { poseBody } from '../actors/body-animation.js';
import { WEAPONS } from '../combat/weapons.js';

export function createAndreiBody(scene) {
  const body = buildHumanoid(ANDREI_LOOK);
  body.root.name = 'andrei';
  scene.add(body.root);
  return body;
}

export function syncAndreiBody(body, p, time) {
  body.root.visible = p.mode === 'foot' || p.mode === 'entering';
  if (!body.root.visible) return;
  body.root.position.set(p.x, p.y, p.z);
  body.root.rotation.y = p.heading;
  const w = WEAPONS[p.arsenal.current];
  const gunUp = !w.melee && !(p.dying > 0) && (p.aim.raised || time - (p.lastFired ?? -9) < 0.8);
  poseBody(body, {
    phase: p.phase, gait: p.gait, time, airborne: !p.onGround, punch: p.punch, down: p.down ?? 0, handsUp: p.handsUp ?? 0,
    aim: gunUp ? 1 : 0, twoHanded: !!w.twoHanded, flinch: p.flinch,
  });
}
