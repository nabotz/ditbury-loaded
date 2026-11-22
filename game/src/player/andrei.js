// Andrei, the player: a former rideshare driver (rated 4.99) who lost the job to HYPERFLOP's
// robotaxis. This module owns his body in the scene and keeps it in step with the state: the
// walk, the punch, the gun raised while aiming or just after a shot, a flinch, the fall, astride
// a motorbike or at the helm of a speedboat (in a car he is out of sight).
import { buildHumanoid } from '../actors/humanoid-model.js';
import { ANDREI_LOOK } from '../actors/cast-looks.js';
import { poseBody } from '../actors/body-animation.js';
import { WEAPONS } from '../combat/weapons.js';
import { bikeLean } from '../vehicles/motorbike-models.js';
import { hullPose, HELM } from '../vehicles/boat-models.js';

export function createAndreiBody(scene) {
  const body = buildHumanoid(ANDREI_LOOK);
  body.root.name = 'andrei';
  body.root.rotation.order = 'YXZ'; // heading first, then a lean on a bike
  scene.add(body.root);
  return body;
}

// On a motorbike he is in plain sight: astride the seat, leaning with the bike.
function rideBike(body, car, time) {
  const back = -0.18;
  body.root.position.set(car.x + Math.sin(car.heading) * back, car.y - 0.02, car.z + Math.cos(car.heading) * back);
  body.root.rotation.set(Math.min(0.25, car.pitch * 3), car.heading, bikeLean(car));
  poseBody(body, { phase: 0, gait: 0, time, riding: 1, down: 0 });
}

// At the helm of a speedboat: standing at the console, riding the swell with the hull.
function standAtHelm(body, car, time) {
  const h = hullPose(car, time);
  body.root.position.set(car.x + Math.sin(car.heading) * HELM.back, car.y + h.bob + HELM.deck, car.z + Math.cos(car.heading) * HELM.back);
  body.root.rotation.set(h.pitch, car.heading, h.roll);
  poseBody(body, { phase: 0, gait: 0, time, down: 0, seated: 0 });
  body.rig.upperArmL.rotation.x = body.rig.upperArmR.rotation.x = -0.7; // hands on the wheel
}

export function syncAndreiBody(body, p, time) {
  // booleans on purpose: three.js only hides an object whose `visible` is exactly false, so an
  // `undefined` from `spec.bike` on an ordinary car left him standing at the driver's door
  const onBike = p.mode === 'car' && !!p.car?.spec.bike;
  const onBoat = p.mode === 'car' && !!p.car?.spec.boat;
  body.root.visible = p.mode === 'foot' || p.mode === 'entering' || onBike || onBoat;
  if (!body.root.visible) return;
  if (onBike) return rideBike(body, p.car, time);
  if (onBoat) return standAtHelm(body, p.car, time);
  body.root.position.set(p.x, p.y, p.z);
  body.root.rotation.set(0, p.heading, 0);
  const w = WEAPONS[p.arsenal.current];
  const gunUp = !w.melee && !(p.dying > 0) && (p.aim.raised || time - (p.lastFired ?? -9) < 0.8);
  poseBody(body, {
    phase: p.phase, gait: p.gait, time, airborne: !p.onGround, punch: p.punch, down: p.down ?? 0, handsUp: p.handsUp ?? 0,
    aim: gunUp ? 1 : 0, twoHanded: !!w.twoHanded, flinch: p.flinch,
  });
}
