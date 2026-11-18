// Andrei, the player: a former rideshare driver (rated 4.99) who lost the job to HYPERFLOP's
// robotaxis. This module owns his body in the scene and keeps it in step with the state.
import { buildHumanoid, ANDREI_LOOK } from '../actors/humanoid-model.js';
import { poseBody } from '../actors/body-animation.js';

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
  poseBody(body, {
    phase: p.phase, gait: p.gait, time, airborne: !p.onGround, punch: p.punch, down: p.down ?? 0, handsUp: p.handsUp ?? 0,
  });
}
