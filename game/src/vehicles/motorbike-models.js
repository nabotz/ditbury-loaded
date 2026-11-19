// The Zipline 600 in the scene: a low-poly sport bike (painted tank, fairing and tail, black
// frame and seat, forks, bars, lamps, two spinning wheels) with a helmeted courier on it while
// someone else rides. It leans into corners and noses up when the throttle bites. When Andrei
// rides, the courier is hidden and his own body sits on it (player/andrei.js).
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { buildHumanoid } from '../actors/humanoid-model.js';
import { poseBody } from '../actors/body-animation.js';

const FRAME = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.5 });
const RUBBER = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
const LAMPS = new THREE.MeshBasicMaterial({ vertexColors: true });
let parts = null;

function bikeParts(spec) {
  if (parts) return parts;
  const paint = new GeometryBuilder();
  paint.box(0, 0.86, 0.12, 0.38, 0.3, 0.72, '#ffffff');   // tank
  paint.box(0, 0.86, 0.62, 0.42, 0.42, 0.3, '#ffffff');   // fairing
  paint.box(0, 0.84, -0.66, 0.3, 0.18, 0.5, '#ffffff');   // tail
  const frame = new GeometryBuilder();
  frame.box(0, 0.6, -0.05, 0.22, 0.22, 1.2, '#1c1f24');   // frame and engine
  frame.box(0, 0.45, 0.05, 0.34, 0.3, 0.5, '#2c3036');    // engine block
  frame.box(0, 0.94, -0.28, 0.3, 0.1, 0.56, '#121316');   // seat
  frame.box(0, 1.08, 0.5, 0.68, 0.05, 0.05, '#1c1f24');   // handlebar
  for (const s of [-1, 1]) {
    frame.addGeometry(new THREE.BoxGeometry(0.05, 0.75, 0.05), new THREE.Matrix4().compose(
      new THREE.Vector3(s * 0.09, 0.7, 0.62), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.32), new THREE.Vector3(1, 1, 1)), '#9aa0a8');
  }
  frame.addGeometry(new THREE.CylinderGeometry(0.05, 0.06, 0.6, 6).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0.16, 0.4, -0.45), '#b8bcc2'); // exhaust
  const lamps = new GeometryBuilder();
  lamps.box(0, 0.92, 0.78, 0.18, 0.1, 0.04, '#fff6dc');
  lamps.box(0, 0.88, -0.92, 0.16, 0.06, 0.04, '#ff2a2a');
  const wheel = new GeometryBuilder();
  const r = spec.wheelR;
  wheel.addGeometry(new THREE.CylinderGeometry(r, r, 0.14, 16).rotateZ(Math.PI / 2), new THREE.Matrix4(), '#151515');
  wheel.addGeometry(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.16, 8).rotateZ(Math.PI / 2), new THREE.Matrix4(), '#c9ccd1');
  parts = { paint: paint.build(), frame: frame.build(), lamps: lamps.build(), wheel: wheel.build() };
  return parts;
}

// A courier in a helmet the colour of the bike.
function buildRider(paint) {
  const rider = buildHumanoid({ skin: '#c58c64', hair: '#121212', top: '#22252b', under: '#22252b', bottom: '#1d2330', shoes: '#111111', jacket: true, bald: true });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshStandardMaterial({ color: paint, metalness: 0.3, roughness: 0.25 }));
  helmet.position.set(0, 0.12, 0.01);
  helmet.scale.set(1, 0.95, 1.12);
  rider.rig.head.add(helmet);
  poseBody(rider, { phase: 0, gait: 0, time: 0, riding: 1 });
  return rider;
}

// The same shape as a car's mesh: { group, body, wheels, extras, paint, paintMesh }.
export function buildBikeMesh(spec, paint, paintMaterial) {
  const p = bikeParts(spec);
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.order = 'YXZ'; // pitch, then lean: the same order as Andrei riding it
  group.add(body);
  const paintMesh = new THREE.Mesh(p.paint, paintMaterial);
  paintMesh.castShadow = true;
  const frame = new THREE.Mesh(p.frame, FRAME);
  frame.castShadow = true;
  body.add(paintMesh, frame, new THREE.Mesh(p.lamps, LAMPS));
  const wheels = [];
  for (const sz of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, spec.wheelR, (sz * spec.wheelbase) / 2);
    const spin = new THREE.Mesh(p.wheel, RUBBER);
    spin.castShadow = true;
    pivot.add(spin);
    body.add(pivot);
    wheels.push({ pivot, spin, front: sz > 0 });
  }
  const rider = buildRider(paint);
  rider.root.position.set(0, -0.02, -0.18);
  body.add(rider.root);
  return { group, body, wheels, extras: { rider }, paint, paintMesh };
}

// How far the bike leans: into the turn, harder the faster it goes; on its stand when parked.
export function bikeLean(car) {
  if (!car.driver) return 0.22;
  return Math.max(-0.5, Math.min(0.5, -car.yawRate * car.forward * 0.035));
}

export function syncBikeMesh(car) {
  const m = car.mesh;
  m.group.position.set(car.x, car.y, car.z);
  m.group.rotation.y = car.heading;
  m.body.rotation.set(Math.min(0.25, car.pitch * 3), 0, bikeLean(car));
  for (const w of m.wheels) {
    if (w.front) w.pivot.rotation.y = car.steerAngle;
    w.spin.rotation.x = car.wheelSpin;
  }
  m.extras.rider.root.visible = !!car.driver && car.driver !== 'player';
}
