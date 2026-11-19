// Low-poly car meshes, built once per model and shared: an extruded side profile for the body,
// a glass cabin with a painted roof, bumpers, lights, steerable spinning wheels, and the extras
// that make a DPD Interceptor or a DitCab recognisable from a block away.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { canvasTexture } from '../render/canvas-textures.js';
import { headlightBeamMaterial, headlightBeamGeometry } from '../render/light-pools.js';
import { buildBikeMesh, syncBikeMesh } from './motorbike-models.js';
import { buildBoatMesh, syncBoatMesh } from './boat-models.js';
import { CAR_CATALOG } from './car-catalog.js';

// Side profiles: [forward, up] points, front at +forward. `upper` parts are painted, `cabin` is glass.
const PROFILES = {
  sedan: {
    lower: [[-2.3, 0.3], [2.3, 0.3], [2.33, 0.6], [2.18, 0.8], [0.95, 0.92], [-1.65, 0.96], [-2.27, 0.9], [-2.33, 0.62]],
    cabin: [[0.95, 0.92], [0.1, 1.4], [-1.0, 1.42], [-1.7, 0.96]], roof: [-1.0, 0.1, 1.42],
  },
  sports: {
    lower: [[-2.22, 0.27], [2.22, 0.27], [2.26, 0.48], [2.08, 0.66], [0.62, 0.78], [-1.72, 0.84], [-2.2, 0.8], [-2.26, 0.5]],
    cabin: [[0.62, 0.78], [-0.25, 1.16], [-0.95, 1.18], [-1.75, 0.84]], roof: [-0.95, -0.25, 1.18], spoiler: true,
  },
  hatch: {
    lower: [[-1.97, 0.3], [1.97, 0.3], [2.0, 0.58], [1.82, 0.78], [0.85, 0.88], [-1.92, 0.92], [-2.0, 0.62]],
    cabin: [[0.85, 0.88], [0.1, 1.42], [-1.6, 1.44], [-1.92, 0.92]], roof: [-1.6, 0.1, 1.44],
  },
  van: {
    lower: [[-2.5, 0.35], [2.5, 0.35], [2.53, 0.78], [2.28, 1.05], [-2.5, 1.05]],
    cabin: [[2.28, 1.05], [1.55, 1.95], [0.9, 1.97], [0.9, 1.05]],
    upper: [[0.9, 1.05], [0.9, 2.0], [-2.5, 2.02], [-2.5, 1.05]],
  },
  truck: {
    lower: [[-2.8, 0.42], [2.8, 0.42], [2.83, 0.85], [2.6, 1.15], [1.25, 1.22], [-2.8, 1.22], [-2.84, 0.82]],
    cabin: [[1.25, 1.22], [0.65, 1.96], [-0.55, 1.98], [-0.65, 1.22]], roof: [-0.55, 0.65, 1.98], bed: true,
  },
};
PROFILES.taxi = PROFILES.sedan;
PROFILES.police = {
  lower: PROFILES.sedan.lower.map(([x, y]) => [x * 1.05, y]),
  cabin: PROFILES.sedan.cabin.map(([x, y]) => [x * 1.05, y]),
  roof: [-1.05, 0.1, 1.42],
};
// a tall, rounded people-mover with a glass bubble: Glide's robotaxi
PROFILES.robotaxi = {
  lower: [[-2.33, 0.32], [2.33, 0.32], [2.36, 0.62], [2.12, 0.86], [1.15, 0.98], [-1.85, 1.0], [-2.3, 0.92], [-2.36, 0.64]],
  cabin: [[1.15, 0.98], [0.55, 1.5], [-1.35, 1.52], [-1.88, 1.0]], roof: [-1.35, 0.55, 1.52],
};
// a low wedge with a black canopy: HYPERFLOP's Ghost prototype
PROFILES.ghost = {
  lower: [[-2.28, 0.28], [2.28, 0.28], [2.32, 0.42], [1.9, 0.62], [0.4, 0.82], [-2.0, 0.86], [-2.3, 0.78], [-2.32, 0.5]],
  cabin: [[1.2, 0.68], [0.1, 1.22], [-1.2, 1.24], [-2.05, 0.86]],
};

function extrudeSide(points, width) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 1 });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // profile forward becomes +z, extrusion becomes the car's width
  return geo;
}

const I4 = new THREE.Matrix4();
const cache = new Map();

function modelParts(type) {
  if (cache.has(type)) return cache.get(type);
  const spec = CAR_CATALOG[type];
  const P = PROFILES[type];
  const W = spec.width;
  const L = spec.length;
  const body = new GeometryBuilder();
  body.addGeometry(extrudeSide(P.lower, W - 0.1), I4, '#ffffff');
  if (P.upper) body.addGeometry(extrudeSide(P.upper, W - 0.14), I4, '#ffffff');
  if (P.roof) body.box(0, P.roof[2] + 0.03, (P.roof[0] + P.roof[1]) / 2, W - 0.12, 0.07, P.roof[1] - P.roof[0] + 0.12, '#ffffff', { bottom: true });
  if (P.spoiler) {
    body.box(0, 1.02, -L / 2 + 0.18, W - 0.2, 0.06, 0.38, '#ffffff', { bottom: true });
    for (const x of [-0.6, 0.6]) body.box(x, 0.92, -L / 2 + 0.2, 0.08, 0.16, 0.12, '#ffffff');
  }
  if (P.bed) {
    for (const x of [-W / 2 + 0.08, W / 2 - 0.08]) body.box(x, 1.4, -L / 2 + 1.05, 0.12, 0.36, 2.0, '#ffffff');
    body.box(0, 1.4, -L / 2 + 0.06, W - 0.1, 0.36, 0.12, '#ffffff');
  }
  const glass = new GeometryBuilder();
  glass.addGeometry(extrudeSide(P.cabin, W - 0.2), I4, '#ffffff');

  const trim = new GeometryBuilder();
  const dark = '#1c1f24';
  trim.box(0, 0.42, L / 2 + 0.02, W - 0.05, 0.22, 0.16, dark);
  trim.box(0, 0.42, -L / 2 - 0.02, W - 0.05, 0.22, 0.16, dark);
  trim.box(0, 0.62, L / 2 + 0.02, W * 0.45, 0.14, 0.08, '#2a2e33');
  for (const s of [-1, 1]) {
    trim.box(s * (W / 2 + 0.06), 0.95, 0.8, 0.14, 0.1, 0.18, dark);
    trim.box(s * (W / 2 - 0.02), 0.34, 0, 0.08, 0.1, L * 0.55, dark);
  }
  const lights = new GeometryBuilder();
  for (const s of [-1, 1]) {
    lights.box(s * (W / 2 - 0.3), 0.66, L / 2 + 0.04, 0.38, 0.12, 0.06, '#fff6dc');
    lights.box(s * (W / 2 - 0.25), 0.72, -L / 2 - 0.04, 0.34, 0.12, 0.06, '#ff2a2a');
  }
  const wheel = new GeometryBuilder();
  const r = spec.wheelR;
  wheel.addGeometry(new THREE.CylinderGeometry(r, r, 0.27, 14).rotateZ(Math.PI / 2), I4, '#1a1a1a');
  wheel.addGeometry(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.29, 8).rotateZ(Math.PI / 2), I4, '#c9ccd1');
  const parts = { body: body.build(), glass: glass.build(), trim: trim.build(), lights: lights.build(), wheel: wheel.build(), spec };
  cache.set(type, parts);
  return parts;
}

const paintCache = new Map();
const paintMaterial = (hex) => {
  if (!paintCache.has(hex)) paintCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, metalness: 0.45, roughness: 0.32, envMapIntensity: 1.2 }));
  return paintCache.get(hex);
};
const GLASS = new THREE.MeshStandardMaterial({ color: '#1d2a36', metalness: 0.6, roughness: 0.08, envMapIntensity: 1.4 });
const TRIM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
const LIGHTS = new THREE.MeshBasicMaterial({ vertexColors: true });
// after dark the lamps burn brighter (the bloom picks them up) and throw a fan on the road
const BEAM = headlightBeamMaterial();
const beamGeometry = new Map();

// 0 by day, about 1 at night: every car's lamps and headlight beams follow the sky.
export function setCarLightsGlow(glow) {
  LIGHTS.color.setScalar(1 + glow * 2.4);
  BEAM.uniforms.uStrength.value = Math.max(0, glow - 0.2) * 0.45;
  BEAM.visible = glow > 0.2;
}
const WHEEL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

let decals = null;
function decalTextures() {
  decals ??= {
    dpd: canvasTexture(512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#f4f4f4'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#16213e'; ctx.font = 'bold 84px Impact, sans-serif'; ctx.fillText('DPD', 22, 92);
      ctx.font = 'bold 30px "Trebuchet MS", sans-serif'; ctx.fillText('DITBURY POLICE', 200, 62); ctx.fillText('now 40% drone', 200, 100);
    }, { repeat: false }),
    cab: canvasTexture(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffc312'; ctx.font = 'bold 44px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DitCab', w / 2, 48);
    }, { repeat: false }),
    // the robotaxi's roof sign: its normal state and its favourite one
    glide: roofSign('GLIDE', '#13c6c6'),
    recalculating: roofSign('RECALCULATING', '#ffb02e'),
    glideSide: canvasTexture(512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#13c6c6'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#05232b'; ctx.font = 'bold 60px Impact, sans-serif'; ctx.fillText('GLIDE', 18, 70);
      ctx.font = 'bold 24px "Trebuchet MS", sans-serif'; ctx.fillText('no driver, no small talk', 200, 58);
    }, { repeat: false }),
    ghostSide: canvasTexture(512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#e9edf2'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0b0f14'; ctx.font = 'bold 54px Impact, sans-serif'; ctx.fillText('HYPERFLOP', 14, 66);
      ctx.fillStyle = '#22e3ff'; ctx.fillText('GHOST', 320, 66);
    }, { repeat: false }),
  };
  return decals;
}

function roofSign(text, colour) {
  return canvasTexture(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = colour; ctx.font = 'bold 66px Impact, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, 72, w - 24);
  }, { repeat: false });
}

const sideDecals = (body, spec, map, y, length) => {
  for (const s of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(length, length * 0.19), new THREE.MeshStandardMaterial({ map, roughness: 0.4 }));
    decal.position.set(s * (spec.width / 2 + 0.005), y, 0);
    decal.rotation.y = s * Math.PI / 2;
    body.add(decal);
  }
};

// The road ahead lit by the headlights after dark (see setCarLightsGlow).
function addHeadlightBeam(group, type, spec) {
  if (!beamGeometry.has(type)) beamGeometry.set(type, headlightBeamGeometry(Math.max(2.2, spec.width * 2.4), 16).translate(0, 0.07, spec.length / 2));
  const beam = new THREE.Mesh(beamGeometry.get(type), BEAM);
  beam.renderOrder = 2;
  group.add(beam);
}

export function buildCarMesh(type, paint) {
  if (CAR_CATALOG[type].bike) {
    const bike = buildBikeMesh(CAR_CATALOG[type], paint, paintMaterial(paint));
    addHeadlightBeam(bike.group, type, CAR_CATALOG[type]);
    return bike;
  }
  if (CAR_CATALOG[type].boat) return buildBoatMesh(CAR_CATALOG[type], paint, paintMaterial(paint));
  const parts = modelParts(type);
  const spec = parts.spec;
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const paintMesh = new THREE.Mesh(parts.body, paintMaterial(paint));
  paintMesh.castShadow = true;
  body.add(paintMesh, new THREE.Mesh(parts.glass, GLASS), new THREE.Mesh(parts.trim, TRIM), new THREE.Mesh(parts.lights, LIGHTS));
  const wheels = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * (spec.width / 2 - 0.17), spec.wheelR, sz * spec.wheelbase / 2);
    const spin = new THREE.Mesh(parts.wheel, WHEEL);
    pivot.add(spin);
    group.add(pivot);
    wheels.push({ pivot, spin, front: sz > 0 });
  }
  addHeadlightBeam(group, type, spec);
  const extras = {};
  if (type === 'police') {
    const d = decalTextures();
    for (const s of [-1, 1]) {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), new THREE.MeshStandardMaterial({ map: d.dpd, roughness: 0.4 }));
      decal.position.set(s * (spec.width / 2 + 0.005), 0.66, 0.1);
      decal.rotation.y = s * Math.PI / 2;
      body.add(decal);
    }
    extras.red = new THREE.MeshBasicMaterial({ color: '#ff1a1a', toneMapped: false });
    extras.blue = new THREE.MeshBasicMaterial({ color: '#1a4dff', toneMapped: false });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.32), new THREE.MeshStandardMaterial({ color: '#222' }));
    bar.position.set(0, 1.5, -0.45);
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.28), extras.red);
    red.position.set(0.33, 1.58, -0.45);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.28), extras.blue);
    blue.position.set(-0.33, 1.58, -0.45);
    body.add(bar, red, blue);
  }
  if (type === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 0.32), new THREE.MeshBasicMaterial({ map: decalTextures().cab }));
    sign.position.set(0, 1.6, -0.45);
    body.add(sign);
  }
  if (type === 'robotaxi') {
    const d = decalTextures();
    sideDecals(body, spec, d.glideSide, 0.62, 2.6);
    // the spinning lidar puck, and the sign that says GLIDE until it says RECALCULATING
    extras.lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.24, 12), new THREE.MeshStandardMaterial({ color: '#20262e', metalness: 0.6, roughness: 0.3 }));
    extras.lidar.position.set(0, 1.68, -0.35);
    extras.signMat = new THREE.MeshBasicMaterial({ map: d.glide, toneMapped: false });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, 0.06), extras.signMat);
    sign.position.set(0, 1.66, 0.25);
    body.add(extras.lidar, sign);
  }
  if (type === 'ghost') {
    sideDecals(body, spec, decalTextures().ghostSide, 0.5, 2.4);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.07, 0.2), new THREE.MeshBasicMaterial({ color: '#22e3ff', toneMapped: false }));
    bar.position.set(0, 1.27, -0.3);
    body.add(bar);
  }
  return { group, body, wheels, extras, paint, paintMesh };
}

// A fresh coat from SprayDay: the body takes the new colour's shared material.
export function repaintCarMesh(mesh, paint) {
  mesh.paintMesh.material = paintMaterial(paint);
  mesh.paint = paint;
}

const RED = new THREE.Color('#ff1a1a');
const BLUE = new THREE.Color('#1a4dff');
const DIM = new THREE.Color('#330808');
const DIMB = new THREE.Color('#080c33');

// Places a car's mesh from its simulation state, with body roll, pitch, steering and wheel spin.
export function syncCarMesh(car, time) {
  if (car.spec.bike) return syncBikeMesh(car);
  if (car.spec.boat) return syncBoatMesh(car, time);
  const m = car.mesh;
  m.group.position.set(car.x, car.y, car.z);
  m.group.rotation.y = car.heading;
  m.body.rotation.set(car.pitch, 0, car.roll);
  for (const w of m.wheels) {
    if (w.front) w.pivot.rotation.y = car.steerAngle;
    w.spin.rotation.x = car.wheelSpin;
  }
  if (m.extras.red) {
    const on = car.siren && Math.floor(time * 6) % 2 === 0;
    m.extras.red.color.copy(car.siren ? (on ? RED : DIM) : DIM);
    m.extras.blue.color.copy(car.siren ? (on ? DIMB : BLUE) : DIMB);
  }
  if (m.extras.lidar) {
    m.extras.lidar.rotation.y = time * 9;
    const d = decalTextures();
    const map = car.glide?.glitch > 0 ? d.recalculating : d.glide;
    if (m.extras.signMat.map !== map) m.extras.signMat.map = map;
  }
}
