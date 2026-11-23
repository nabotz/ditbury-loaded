// The Zipline 600 in the scene: a sport bike shaped in code (a sculpted tank, a nose fairing
// with its screen and lamp, side panels and an upswept tail in the paint; a twin-spar frame, a
// finned engine, gold forks, a swingarm and an upswept exhaust; three-spoke wheels with brake
// discs) with a helmeted courier on it while someone else rides. It leans into corners and noses
// up when the throttle bites. When Andrei rides, the courier is hidden and his own body sits on
// it (player/andrei.js).
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { ellipsoid, tube } from '../render/shapes.js';
import { buildHumanoid } from '../actors/humanoid-model.js';
import { poseBody } from '../actors/body-animation.js';

const FRAME = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55 });
const RUBBER = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
const LAMPS = new THREE.MeshBasicMaterial({ vertexColors: true });
const SCREEN = new THREE.MeshPhysicalMaterial({ color: '#1d2a36', metalness: 0.1, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.75 });
let parts = null;

const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

// A round bar from a to b.
function rod(b, a, c, r, colour) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...c);
  const m = new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()), new THREE.Vector3(1, 1, 1));
  b.addGeometry(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 8), m, colour);
}

function bikeParts(spec) {
  if (parts) return parts;
  const r = spec.wheelR;
  const fz = spec.wheelbase / 2;
  const paint = new GeometryBuilder();
  paint.addGeometry(ellipsoid(0.17, 0.12, 0.3, 12, 8), at(0, 0.9, 0.1, -0.12), '#ffffff');      // tank
  paint.addGeometry(ellipsoid(0.15, 0.17, 0.32, 12, 8), at(0, 0.88, 0.56, 0.4), '#ffffff');     // fairing
  paint.addGeometry(ellipsoid(0.15, 0.12, 0.22, 10, 6), at(0, 0.72, 0.34, 0.2), '#ffffff');     // fairing flanks
  paint.addGeometry(ellipsoid(0.13, 0.1, 0.24, 10, 6), at(0, 0.8, -0.3), '#ffffff');            // side panels
  paint.addGeometry(ellipsoid(0.1, 0.07, 0.3, 10, 6), at(0, 0.94, -0.62, 0.22), '#ffffff');     // tail
  paint.addGeometry(tube([{ y: 0, rx: r + 0.035, rz: r + 0.035 }, { y: 0.1, rx: r + 0.035, rz: r + 0.035 }], 10, { arc: [0.35, 1.75] }).rotateZ(Math.PI / 2).translate(0.05, 0, 0), at(0, r, fz), '#ffffff'); // front mudguard
  const frame = new GeometryBuilder();
  for (const s of [-1, 1]) {
    rod(frame, [s * 0.11, 0.98, 0.46], [s * 0.13, 0.62, -0.2], 0.035, '#2a2d33');             // twin spars
    rod(frame, [s * 0.12, 0.5, -0.16], [s * 0.1, r, -fz], 0.032, '#2a2d33');                   // swingarm
    rod(frame, [s * 0.085, 1.02, 0.5], [s * 0.085, r, fz], 0.03, '#c9a54a');                    // forks
    rod(frame, [s * 0.09, 1.08, 0.47], [s * 0.34, 1.08, 0.42], 0.016, '#1c1f24');               // bars
    rod(frame, [s * 0.3, 1.08, 0.425], [s * 0.38, 1.08, 0.415], 0.024, '#0c0d0f');             // grips
  }
  frame.box(0, 0.52, 0.04, 0.3, 0.28, 0.42, '#2c3036');                                          // engine
  for (let i = 0; i < 4; i++) frame.box(0, 0.68 + i * 0.035, 0.18, 0.28, 0.012, 0.2, '#6a6f77'); // cylinder fins
  frame.addGeometry(ellipsoid(0.13, 0.045, 0.28, 10, 6), at(0, 1.0, -0.3, 0.05), '#121316');       // seat
  rod(frame, [0.13, 0.42, 0.0], [0.17, 0.62, -0.62], 0.035, '#b8bcc2');                          // exhaust pipe
  frame.addGeometry(new THREE.CylinderGeometry(0.06, 0.07, 0.34, 10), at(0.19, 0.72, -0.78, -1.2), '#c9ccd1'); // silencer
  const lamps = new GeometryBuilder();
  lamps.addGeometry(ellipsoid(0.09, 0.05, 0.03, 10, 6), at(0, 0.88, 0.85, 0.35), '#fff6dc');
  lamps.box(0, 0.98, -0.9, 0.14, 0.04, 0.03, '#ff2a2a');
  for (const s of [-1, 1]) lamps.box(s * 0.13, 0.9, 0.72, 0.04, 0.025, 0.03, '#ffa31a');
  const wheel = new GeometryBuilder();
  const tyre = [[r - 0.09, -0.06], [r - 0.03, -0.072], [r, -0.04], [r + 0.006, 0], [r, 0.04], [r - 0.03, 0.072], [r - 0.09, 0.06]].map(([x, y]) => new THREE.Vector2(x, y));
  wheel.addGeometry(new THREE.LatheGeometry(tyre, 20).rotateZ(Math.PI / 2), new THREE.Matrix4(), '#151515');
  wheel.addGeometry(new THREE.TorusGeometry(r - 0.1, 0.014, 5, 20).rotateY(Math.PI / 2), new THREE.Matrix4(), '#2e3238');
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    wheel.addGeometry(new THREE.BoxGeometry(0.03, r - 0.12, 0.035), at(0, Math.cos(a) * (r - 0.12) / 2, Math.sin(a) * (r - 0.12) / 2, a), '#2e3238');
  }
  for (const s of [-1, 1]) wheel.addGeometry(new THREE.CylinderGeometry(0.15, 0.15, 0.008, 18).rotateZ(Math.PI / 2), at(s * 0.045, 0, 0), '#9aa0a8');
  wheel.addGeometry(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10).rotateZ(Math.PI / 2), new THREE.Matrix4(), '#c9ccd1');
  parts = { paint: paint.build(), frame: frame.build(), lamps: lamps.build(), wheel: wheel.build() };
  return parts;
}

// A courier in a helmet the colour of the bike, its visor dark.
function buildRider(paint) {
  const rider = buildHumanoid({ skin: '#c58c64', hair: '#121212', top: '#22252b', under: '#22252b', bottom: '#1d2330', shoes: '#111111', jacket: true, bald: true });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.3, roughness: 0.25, clearcoat: 1 }));
  helmet.position.set(0, 0.14, 0.005);
  helmet.scale.set(1, 1.02, 1.12);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.158, 14, 8, Math.PI / 2 - 0.9, 1.8, 1.15, 0.6), SCREEN);
  visor.position.copy(helmet.position);
  visor.scale.copy(helmet.scale);
  rider.rig.head.add(helmet, visor);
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
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), SCREEN);
  screen.position.set(0, 1.03, 0.63);
  screen.rotation.x = -0.75;
  body.add(paintMesh, frame, screen, new THREE.Mesh(p.lamps, LAMPS));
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
