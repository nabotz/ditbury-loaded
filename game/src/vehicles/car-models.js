// Car meshes, built once per model and shared: the shaped bodywork from vehicles/car-bodies.js in
// clear-coated paint, window glass with its seals, black and chrome trim (grille, bumpers,
// sills, mirrors, door handles, exhausts), lamps that glow after dark (headlights, tail lights,
// indicators), number plates, wheels from vehicles/wheel-models.js that steer and spin, and the
// extras that make a DPD Interceptor, a DitCab, a Glide robotaxi or HYPERFLOP's Ghost
// recognisable from a block away (vehicles/car-liveries.js paints their markings).
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { headlightBeamMaterial, headlightBeamGeometry } from '../render/light-pools.js';
import { canvasTexture } from '../render/canvas-textures.js';
import { buildBikeMesh, syncBikeMesh } from './motorbike-models.js';
import { buildBoatMesh, syncBoatMesh } from './boat-models.js';
import { bodyParts, finish } from './car-bodies.js';
import { buildWheelGeometry } from './wheel-models.js';
import { carLiveries, plateTexture } from './car-liveries.js';
import { CAR_CATALOG } from './car-catalog.js';
import { plateOf } from '../systems/heat-memory.js';

// Heights of the headlights and tail lights on each model.
const LAMPS = {
  sedan: [0.66, 0.82], taxi: [0.66, 0.82], police: [0.66, 0.82], sports: [0.54, 0.7], hatch: [0.64, 0.78],
  van: [0.82, 1.0], truck: [0.94, 1.1], robotaxi: [0.7, 0.8], ghost: [0.5, 0.66],
};
const BLACK = '#121417';
const SEAL = '#0d0f12';
const CHROME_TINT = '#dfe3e8';

const cache = new Map();

function modelParts(type) {
  if (cache.has(type)) return cache.get(type);
  const spec = CAR_CATALOG[type];
  const W = spec.width;
  const L = spec.length;
  const body = bodyParts(type, spec);
  const { paint, trim } = body;
  const chrome = new GeometryBuilder();
  const lamps = new GeometryBuilder();
  const plates = new GeometryBuilder();
  const [hf, hr] = LAMPS[type];
  const nose = (u) => body.noseAt(u);
  const tail = (u) => body.tailAt(u);
  const clean = type === 'ghost' || type === 'robotaxi';

  // front: the lower intake, the grille with its chrome bars, the lamps wrapping round the corners
  trim.box(0, 0.37, nose(0.37) - 0.035, W * 0.74, 0.11, 0.1, BLACK);
  if (!clean) {
    trim.box(0, hf - 0.06, nose(hf - 0.06) - 0.025, W * 0.4, 0.15, 0.06, '#0b0c0e');
    for (const y of [hf - 0.1, hf - 0.06, hf - 0.02]) chrome.box(0, y, nose(hf - 0.06) + 0.008, W * 0.38, 0.012, 0.02, CHROME_TINT);
  } else {
    lamps.box(0, hf + 0.02, nose(hf + 0.02) + 0.005, W * 0.62, 0.025, 0.04, type === 'ghost' ? '#7af2ff' : '#e9fbff');
  }
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.3);
    // a headlight: a black housing, a chrome reflector, two projector lamps and a running-light strip
    const lh = clean ? 0.06 : 0.11;
    trim.box(x, hf, nose(hf) - 0.03, 0.44, lh + 0.03, 0.1, SEAL);
    chrome.box(x, hf, nose(hf) - 0.025, 0.4, lh, 0.1, '#c9d0d8');
    for (const dx of [-0.09, 0.09]) lamps.box(x + dx, hf + 0.005, nose(hf) - 0.02, 0.1, lh * 0.62, 0.1, '#fffaf0');
    lamps.box(x, hf - lh / 2 + 0.008, nose(hf) - 0.018, 0.36, 0.014, 0.1, '#f4fbff');
    lamps.box(s * (W / 2 - 0.13), hf - 0.11, nose(hf - 0.11) - 0.02, 0.13, 0.045, 0.07, '#ffa31a');
    // the rear lamps, with a white reversing light inboard
    lamps.box(x, hr, tail(hr) + 0.02, 0.46, 0.12, 0.1, '#ff2424');
    lamps.box(s * (W / 2 - 0.58), hr, tail(hr) + 0.018, 0.12, 0.08, 0.1, '#fdf8ee');
    trim.box(x, hr, tail(hr) + 0.03, 0.5, 0.15, 0.1, SEAL);
  }
  if (type === 'sports' || type === 'ghost' || type === 'robotaxi') lamps.box(0, hr + 0.04, tail(hr + 0.04) + 0.02, W * 0.5, 0.03, 0.08, '#ff2424');
  // rear: the lower valance (a diffuser on the quick ones) and the exhausts
  trim.box(0, 0.36, tail(0.36) + 0.035, W * 0.8, 0.12, 0.1, BLACK);
  if (type === 'sports' || type === 'ghost') for (const x of [-0.45, -0.15, 0.15, 0.45]) trim.box(x, 0.33, tail(0.33) + 0.06, 0.03, 0.1, 0.16, BLACK);
  if (!spec.robot) {
    const pipes = type === 'sports' ? [-0.55, -0.42, 0.42, 0.55] : [-0.5];
    for (const x of pipes) chrome.addGeometry(new THREE.CylinderGeometry(0.04, 0.045, 0.16, 10).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(x, 0.3, tail(0.34) + 0.02), CHROME_TINT);
  }
  // sides: a black sill between the arches, door shut lines, handles, mirrors
  const arch = spec.wheelR + 0.14;
  const sillLen = spec.wheelbase - 2 * arch;
  const glass = body.shape.glass;
  const doors = glass
    ? [glass[3][0], ...(body.shape.bPillar !== undefined ? [body.shape.bPillar] : []), glass[0][0] + (body.shape.bPillar !== undefined ? 0.08 : 0.45)]
    : [body.windscreen - 0.05, body.shape.cab.side[2][0] - 0.06];
  for (const s of [-1, 1]) {
    trim.box(s * (W / 2 - 0.015), 0.32, 0, 0.05, 0.09, sillLen, BLACK);
    for (const f of doors) trim.box(s * (W / 2 + 0.001), (0.42 + body.belt) / 2, f, 0.008, body.belt - 0.44, 0.012, SEAL);
    for (let i = 1; i < doors.length; i++) chrome.box(s * (W / 2 + 0.008), body.belt - 0.1, doors[i] + 0.16, 0.02, 0.026, 0.13, CHROME_TINT);
    // a door mirror on a short arm from the base of the A-pillar, its indicator on the front
    const mz = body.windscreen - 0.16;
    trim.box(s * (W / 2 - 0.06), body.belt + 0.04, mz + 0.03, 0.2, 0.04, 0.07, BLACK);
    paint.box(s * (W / 2 + 0.07), body.belt + 0.07, mz, 0.15, 0.1, 0.09, '#ffffff', { bottom: true });
    trim.box(s * (W / 2 + 0.07), body.belt + 0.07, mz - 0.046, 0.13, 0.08, 0.006, '#2c3440');
    lamps.box(s * (W / 2 + 0.1), body.belt + 0.05, mz + 0.046, 0.06, 0.016, 0.006, '#ffa31a');
  }
  if (body.shape.spoiler) {
    paint.box(0, 1.0, -L / 2 + 0.22, W - 0.24, 0.04, 0.3, '#ffffff', { bottom: true });
    for (const x of [-0.55, 0.55]) trim.box(x, 0.92, -L / 2 + 0.24, 0.05, 0.14, 0.12, BLACK);
  }
  if (body.shape.bed) {
    // the pickup's bed: walls, a tailgate and a ribbed black liner
    const bedLen = L / 2 - 0.78;
    const bz = -L / 2 + bedLen / 2 + 0.02;
    for (const s of [-1, 1]) paint.box(s * (W / 2 - 0.05), 1.2, bz, 0.1, 0.42, bedLen, '#ffffff', { bottom: true });
    paint.box(0, 1.2, -L / 2 + 0.06, W - 0.02, 0.42, 0.1, '#ffffff', { bottom: true });
    trim.box(0, 1.02, bz, W - 0.2, 0.03, bedLen - 0.12, '#1a1c1f');
    for (let i = 0; i < 5; i++) trim.box(-0.6 + i * 0.3, 1.04, bz, 0.05, 0.02, bedLen - 0.14, '#24272b');
  }
  if (type === 'police') {
    // a push bar on the nose
    for (const x of [-0.36, 0.36]) trim.box(x, 0.56, nose(0.56) + 0.1, 0.06, 0.4, 0.06, BLACK);
    trim.box(0, 0.7, nose(0.7) + 0.1, 0.78, 0.06, 0.06, BLACK);
    trim.box(0, 0.58, nose(0.58) + 0.1, 0.78, 0.05, 0.06, BLACK);
    trim.addGeometry(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 4), new THREE.Matrix4().makeTranslation(0.45, body.belt + 0.4, -1.8), BLACK);
  }
  // number plates: the texture's whole width on each, the front one low, the rear one on the boot
  plateQuad(plates, 0, 0.44, nose(0.44) + 0.01, 0.52, 0.12, 1);
  plateQuad(plates, 0, hr - 0.2, tail(hr - 0.2) - 0.01, 0.52, 0.12, -1);

  const bend = body.bend;
  const parts = {
    spec, body,
    paint: finish(paint, bend), glass: finish(body.glass, bend), trim: finish(trim, bend),
    chrome: finish(chrome, bend), lamps: finish(lamps, bend), plates: finish(plates, (x, y, z) => bend(x, y, z)),
    wheel: buildWheelGeometry(type, spec),
    wheelX: W / 2 - (type === 'van' || type === 'truck' ? 0.13 : type === 'sports' || type === 'ghost' ? 0.15 : 0.12) - 0.035,
  };
  cache.set(type, parts);
  return parts;
}

function plateQuad(b, x, y, z, w, h, facing) {
  const n = [0, 0, facing];
  const pts = [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]];
  const uvs = facing > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[1, 0], [0, 0], [0, 1], [1, 1]];
  if (facing > 0) b.quad(pts[0], pts[1], pts[2], pts[3], n, uvs, '#ffffff');
  else b.quad(pts[1], pts[0], pts[3], pts[2], n, [uvs[1], uvs[0], uvs[3], uvs[2]], '#ffffff');
}

const paintCache = new Map();
const paintMaterial = (hex) => {
  if (!paintCache.has(hex)) {
    paintCache.set(hex, new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.42, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.25 }));
  }
  return paintCache.get(hex);
};
const GLASS = new THREE.MeshPhysicalMaterial({ color: '#16202a', metalness: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, vertexColors: false });
const TRIM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
const CHROME = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.18, envMapIntensity: 1.5 });
const LIGHTS = new THREE.MeshBasicMaterial({ vertexColors: true });
const WHEEL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });
// after dark the lamps burn brighter (the bloom picks them up) and throw a fan on the road
const BEAM = headlightBeamMaterial();
const beamGeometry = new Map();
const plateMaterials = new Map();
let plateCount = 0;

// 0 by day, about 1 at night: every car's lamps and headlight beams follow the sky.
export function setCarLightsGlow(glow) {
  LIGHTS.color.setScalar(1 + glow * 2.4);
  BEAM.uniforms.uStrength.value = Math.max(0, glow - 0.2) * 0.45;
  BEAM.visible = glow > 0.2;
}

function plateMaterial(type) {
  const liv = carLiveries();
  const key = type === 'police' ? 'dpd' : plateCount++ % liv.plates.length;
  if (!plateMaterials.has(key)) plateMaterials.set(key, new THREE.MeshStandardMaterial({ map: key === 'dpd' ? liv.dpdPlate : liv.plates[key], roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 }));
  return plateMaterials.get(key);
}

// A flat decal on the body: a plane facing `ry`, pushed a whisker off the paint.
function decal(body, map, w, h, x, y, z, ry, basic = false) {
  const mat = basic ? new THREE.MeshBasicMaterial({ map, toneMapped: false })
    : new THREE.MeshPhysicalMaterial({ map, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08, polygonOffset: true, polygonOffsetFactor: -2 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  body.add(m);
  return m;
}

// A soft additive halo for a flashing lamp, so a light bar reads from a block away.
let haloMap = null;
function halo(colour) {
  haloMap ??= canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { repeat: false });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloMap, color: colour, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  s.scale.setScalar(2.2);
  return s;
}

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
  const { spec, body: shape } = parts;
  const W = spec.width;
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const paintMesh = new THREE.Mesh(parts.paint, paintMaterial(paint));
  paintMesh.castShadow = true;
  const glass = new THREE.Mesh(parts.glass, GLASS);
  glass.castShadow = true;
  const plates = new THREE.Mesh(parts.plates, plateMaterial(type));
  body.add(paintMesh, glass, new THREE.Mesh(parts.trim, TRIM), new THREE.Mesh(parts.chrome, CHROME), new THREE.Mesh(parts.lamps, LIGHTS), plates);
  const wheels = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * parts.wheelX, spec.wheelR, sz * spec.wheelbase / 2);
    const spin = new THREE.Mesh(parts.wheel, WHEEL);
    spin.castShadow = true;
    pivot.add(spin);
    group.add(pivot);
    wheels.push({ pivot, spin, front: sz > 0 });
  }
  addHeadlightBeam(group, type, spec);
  const extras = {};
  const liv = carLiveries();
  const roof = shape.roof;
  if (type === 'police') {
    // white with navy doors and a navy band on the boot, a light bar that floods red and blue
    for (const s of [-1, 1]) decal(body, liv.dpdDoor, 2.15, 0.54, s * (W / 2 + 0.004), 0.62, -0.05, s * Math.PI / 2);
    const boot = LAMPS.police[1];
    decal(body, liv.dpdBoot, 0.62, 0.12, 0, boot, shape.tailAt(boot) - 0.006, Math.PI);
    extras.red = new THREE.MeshBasicMaterial({ color: '#ff1a1a', toneMapped: false });
    extras.blue = new THREE.MeshBasicMaterial({ color: '#1a4dff', toneMapped: false });
    const bar = new THREE.Group();
    bar.position.set(0, roof.y, roof.z - 0.05);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.3), new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.5 }));
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.26), extras.red);
    red.position.set(0.34, 0.07, 0);
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.26), extras.blue);
    blue.position.set(-0.34, 0.07, 0);
    const white = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.27), new THREE.MeshBasicMaterial({ color: '#f4f6ff' }));
    white.position.set(0, 0.06, 0);
    extras.redHalo = halo('#ff2a2a');
    extras.redHalo.position.set(0.4, 0.1, 0);
    extras.blueHalo = halo('#2a5cff');
    extras.blueHalo.position.set(-0.4, 0.1, 0);
    bar.add(base, red, blue, white, extras.redHalo, extras.blueHalo);
    body.add(bar);
  }
  if (type === 'taxi') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.26, 0.32), new THREE.MeshBasicMaterial({ map: liv.cab }));
    sign.position.set(0, roof.y + 0.12, roof.z - 0.1);
    body.add(sign);
    for (const s of [-1, 1]) decal(body, liv.cabSide, 2.4, 0.15, s * (W / 2 + 0.004), 0.58, -0.05, s * Math.PI / 2);
  }
  if (type === 'robotaxi') {
    for (const s of [-1, 1]) decal(body, liv.glideSide, 2.6, 0.49, s * (W / 2 + 0.004), 0.62, 0, s * Math.PI / 2);
    // the spinning lidar puck, corner sensors, and the sign that says GLIDE until it says RECALCULATING
    extras.lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 14), new THREE.MeshStandardMaterial({ color: '#20262e', metalness: 0.6, roughness: 0.3 }));
    extras.lidar.position.set(0, roof.y + 0.12, roof.z - 0.4);
    extras.signMat = new THREE.MeshBasicMaterial({ map: liv.glide, toneMapped: false });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.22, 0.06), extras.signMat);
    sign.position.set(0, roof.y + 0.12, roof.z + 0.3);
    body.add(extras.lidar, sign);
    for (const s of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.12), TRIM_DARK);
      pod.position.set(s * (W / 2 - 0.02), 1.02, spec.length / 2 - 0.55);
      body.add(pod);
    }
  }
  if (type === 'ghost') {
    // matte black with HYPERFLOP's cyan: the roof bar, light strips down both sills and across the
    // tail, and a glow on the road under it, so the prototype is the car you look at in any chase
    for (const s of [-1, 1]) decal(body, liv.ghostSide, 2.4, 0.46, s * (W / 2 + 0.004), 0.5, -0.1, s * Math.PI / 2);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.18), GHOST_CYAN);
    bar.position.set(0, roof.y - 0.02, roof.z - 0.2);
    body.add(bar);
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.035, spec.wheelbase - 0.9), GHOST_CYAN);
      strip.position.set(s * (W / 2 + 0.012), 0.4, 0);
      body.add(strip);
    }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(W * 0.74, 0.03, 0.03), GHOST_CYAN);
    tail.position.set(0, 0.34, shape.tailAt(0.34) - 0.02);
    body.add(tail);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(W + 1.6, spec.length + 1.4).rotateX(-Math.PI / 2), underglowMaterial());
    glow.position.y = 0.035;
    glow.renderOrder = 2;
    group.add(glow);
  }
  return { group, body, wheels, extras, paint, paintMesh, plates, plateText: null };
}

// The car Andrei drives carries its own plate, the one the DPD's notices print.
function ownPlate(m, car) {
  const text = plateOf(car);
  if (m.plateText === text) return;
  m.plateText = text;
  m.plates.material = new THREE.MeshStandardMaterial({ map: plateTexture(text), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
}

const TRIM_DARK = new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.4, metalness: 0.4 });
const GHOST_CYAN = new THREE.MeshBasicMaterial({ color: '#22e3ff', toneMapped: false });

// A soft oval of cyan light on the road, added on top of it.
let underglow = null;
function underglowMaterial() {
  underglow ??= new THREE.MeshBasicMaterial({
    map: canvasTexture(128, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      ctx.scale(1, h / w);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.55, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-w / 2, -w / 2, w, w);
    }, { repeat: false }),
    color: '#22e3ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  return underglow;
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
  if (car.driver === 'player' && car.type !== 'police') ownPlate(m, car);
  const x = m.extras;
  if (x.red) {
    // the bar flashes red and blue out of step, six times a second, each with its halo; for a
    // moment in every flash both are lit
    const phase = (time * 6) % 2;
    const redOn = car.siren && phase < 1.3;
    const blueOn = car.siren && (phase >= 1 || phase < 0.3);
    x.red.color.copy(redOn ? RED : DIM);
    x.blue.color.copy(blueOn ? BLUE : DIMB);
    x.redHalo.material.opacity = redOn ? 0.85 : 0;
    x.blueHalo.material.opacity = blueOn ? 0.85 : 0;
  }
  if (x.lidar) {
    x.lidar.rotation.y = time * 9;
    const d = carLiveries();
    const map = car.glide?.glitch > 0 ? d.recalculating : d.glide;
    if (x.signMat.map !== map) x.signMat.map = map;
  }
}
