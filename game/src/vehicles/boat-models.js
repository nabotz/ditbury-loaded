// The Riptide 24 in the scene: a deep-V hull lofted from cross-sections (a fine bow that lifts
// and narrows to a point, hard chines, a rising sheer line, a flat transom), painted topsides over
// a dark bottom, a white cap on the gunwale, a cockpit with its sole and inner sides, a foredeck
// with a chrome bow rail, a centre console with its windscreen and wheel, a bench, a big
// outboard on the transom, red and green running lights, and a foaming wake that grows with
// speed. It bobs on the swell when moored and rides bow-up when it is flying.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { canvasTexture } from '../render/canvas-textures.js';
import { ellipsoid } from '../render/shapes.js';
import { smoothNormals } from './car-bodies.js';

const TRIM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
const CHROME = new THREE.MeshStandardMaterial({ color: '#dfe3e8', roughness: 0.18, metalness: 1 });
const GLASS = new THREE.MeshStandardMaterial({ color: '#1d2a36', metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.7 });
const NAV = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
let parts = null;
let wakeMap = null;

// The hull's shape along its length (z from the transom at -3.6 to the bow at +3.62).
const STATIONS = [-3.6, -2.6, -1.6, -0.6, 0.3, 1.1, 1.8, 2.4, 2.9, 3.25, 3.5, 3.62];
const halfBeam = (z) => (z < 0.6 ? 1.25 : 1.25 * Math.sqrt(Math.max(0, 1 - ((z - 0.6) / 3.03) ** 2)));
const sheer = (z) => 1.05 + 0.16 * (Math.max(0, z) / 3.62) ** 2;
const keel = (z) => -0.05 + 0.55 * (Math.max(0, z - 1.4) / 2.22) ** 2;
const chine = (z) => keel(z) + 0.3 + 0.12 * Math.max(0, z - 1.4) / 2.22;
const SOLE = 0.87;
const FOREDECK = 1.1;

// A section as five points: port gunwale, port chine, keel, starboard chine, starboard gunwale.
function section(z) {
  const hw = halfBeam(z);
  return [[-hw, sheer(z), z], [-hw * 0.93, chine(z), z], [0, keel(z), z], [hw * 0.93, chine(z), z], [hw, sheer(z), z]];
}

// A quad whose normal points away from the hull's middle line (x 0, y 0.4) or towards it.
function panel(b, pts, colour, inward = false) {
  const mid = pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length, m[2] + p[2] / pts.length], [0, 0, 0]);
  const u = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]];
  const w = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
  let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  const len = Math.hypot(...n) || 1;
  n = n.map((v) => v / len);
  const out = n[0] * mid[0] + n[1] * (mid[1] - 0.4) + n[2] * (mid[2] < 3.3 ? 0 : 1);
  if ((out < 0) !== inward) n = n.map((v) => -v);
  b.polygon(pts, n, colour);
}

function boatParts() {
  if (parts) return parts;
  const hull = new GeometryBuilder();
  const trim = new GeometryBuilder();
  const secs = STATIONS.map(section);
  for (let i = 0; i < secs.length - 1; i++) {
    const [A, B] = [secs[i], secs[i + 1]];
    for (let k = 0; k < 4; k++) {
      const quad = [A[k], A[k + 1], B[k + 1], B[k]];
      // painted topsides above the chines, a dark bottom below them
      if (k === 0 || k === 3) panel(hull, quad, '#ffffff');
      else panel(trim, quad, '#1b2430');
    }
  }
  hull.polygon(secs[0], [0, 0, -1], '#ffffff'); // the transom
  // the cockpit: its sole, its inner sides and a white cap on the gunwale, a bulkhead at the foredeck
  const inner = (z, y) => halfBeam(z) - 0.08 - (sheer(z) - y) * 0.02;
  const cockpit = STATIONS.filter((z) => z <= 1.1);
  for (let i = 0; i < cockpit.length - 1; i++) {
    const [z0, z1] = [cockpit[i] + (i === 0 ? 0.06 : 0), cockpit[i + 1]];
    panel(trim, [[-inner(z0, SOLE), SOLE, z0], [inner(z0, SOLE), SOLE, z0], [inner(z1, SOLE), SOLE, z1], [-inner(z1, SOLE), SOLE, z1]], '#e7e1d3');
    for (const s of [-1, 1]) {
      panel(trim, [[s * inner(z0, SOLE), SOLE, z0], [s * inner(z0, sheer(z0)), sheer(z0), z0], [s * inner(z1, sheer(z1)), sheer(z1), z1], [s * inner(z1, SOLE), SOLE, z1]], '#f2efe8', true);
      panel(trim, [[s * inner(z0, sheer(z0)), sheer(z0) + 0.005, z0], [s * halfBeam(z0), sheer(z0) + 0.005, z0], [s * halfBeam(z1), sheer(z1) + 0.005, z1], [s * inner(z1, sheer(z1)), sheer(z1) + 0.005, z1]], '#d9d4c8');
    }
  }
  const fore = STATIONS.filter((z) => z >= 1.1);
  const deckY = (z) => Math.max(FOREDECK, sheer(z) - 0.02);
  for (let i = 0; i < fore.length - 1; i++) {
    const [z0, z1] = [fore[i], fore[i + 1]];
    panel(trim, [[-halfBeam(z0), deckY(z0), z0], [halfBeam(z0), deckY(z0), z0], [halfBeam(z1), deckY(z1), z1], [-halfBeam(z1), deckY(z1), z1]], '#f4f1ea');
  }
  trim.polygon([[-inner(1.1, SOLE), SOLE, 1.1], [inner(1.1, SOLE), SOLE, 1.1], [inner(1.1, SOLE), deckY(1.1), 1.1], [-inner(1.1, SOLE), deckY(1.1), 1.1]], [0, 0, -1], '#f2efe8');
  // the console, its dash and wheel; the bench with its cushions; the outboard and its cowling
  trim.box(0, 1.24, 0.2, 0.95, 0.74, 0.78, '#f5f5f5');
  trim.box(0, 1.62, 0.3, 0.9, 0.06, 0.5, '#1c2128');
  trim.addGeometry(new THREE.TorusGeometry(0.16, 0.025, 6, 16), new THREE.Matrix4().compose(new THREE.Vector3(0, 1.55, -0.24), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0)), new THREE.Vector3(1, 1, 1)), '#16181c');
  trim.box(0, 1.08, -2.2, 2.0, 0.42, 0.7, '#f2efe8');
  trim.box(0, 1.33, -2.2, 1.9, 0.1, 0.64, '#1f6f8b');
  trim.box(0, 1.55, -2.5, 1.9, 0.45, 0.1, '#1f6f8b');
  trim.box(0, 0.62, -3.78, 0.22, 0.9, 0.3, '#1c1f24');
  trim.addGeometry(ellipsoid(0.32, 0.4, 0.42, 12, 8), new THREE.Matrix4().makeTranslation(0, 1.32, -3.9), '#24282f');
  trim.box(0, 1.2, -3.66, 0.5, 0.18, 0.1, '#1c1f24');
  parts = { hull: hull.build(), trim: trim.build(), rail: railGeometry(), nav: navGeometry() };
  smoothNormals(parts.hull, 0.45);
  smoothNormals(parts.trim, 0.45);
  return parts;
}

// A chrome rail round the foredeck on short stanchions.
function railGeometry() {
  const b = new GeometryBuilder();
  const rod = (a, c, r) => {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...c);
    const m = new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()), new THREE.Vector3(1, 1, 1));
    b.addGeometry(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 6), m, '#ffffff');
  };
  const pts = [1.2, 1.9, 2.5, 3.0, 3.35].map((z) => [halfBeam(z) - 0.06, sheer(z) + 0.28, z]);
  for (const s of [-1, 1]) {
    for (let i = 0; i < pts.length; i++) {
      const [x, y, z] = pts[i];
      rod([s * x, y - 0.28, z], [s * x, y, z], 0.015);
      if (i > 0) rod([s * pts[i - 1][0], pts[i - 1][1], pts[i - 1][2]], [s * x, y, z], 0.018);
    }
  }
  rod([-pts[4][0], pts[4][1], pts[4][2]], [pts[4][0], pts[4][1], pts[4][2]], 0.018);
  return b.build();
}

function navGeometry() {
  const nav = new GeometryBuilder();
  nav.box(halfBeam(1.6) - 0.05, sheer(1.6) + 0.06, 1.6, 0.1, 0.08, 0.18, '#2bff7a');
  nav.box(-halfBeam(1.6) + 0.05, sheer(1.6) + 0.06, 1.6, 0.1, 0.08, 0.18, '#ff2a2a');
  nav.box(0, 1.75, 0.2, 0.08, 0.08, 0.08, '#ffffff');
  return nav.build();
}

// Foam spreading in a V from the transom, white on black for additive blending.
function wakeTexture() {
  wakeMap ??= canvasTexture(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const t = 1 - y / h; // 0 at the stern (the bottom row, uv 0), 1 far behind
      const spread = 0.12 + t * 0.38;
      const fade = (1 - t) ** 1.5;
      for (const side of [-1, 1]) {
        const x = w / 2 + side * spread * w;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
        g.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 10, y, 20, 1);
      }
      ctx.fillStyle = `rgba(255,255,255,${0.35 * fade * (1 - t)})`;
      ctx.fillRect(w / 2 - 14 * (1 - t), y, 28 * (1 - t), 1);
    }
  }, { repeat: false });
  return wakeMap;
}

export function buildBoatMesh(spec, paint, paintMaterial) {
  const p = boatParts();
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.rotation.order = 'YXZ';
  group.add(body);
  const paintMesh = new THREE.Mesh(p.hull, paintMaterial);
  paintMesh.castShadow = true;
  const trim = new THREE.Mesh(p.trim, TRIM);
  trim.castShadow = true;
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.04), GLASS);
  screen.position.set(0, 1.82, 0.5);
  screen.rotation.x = -0.45;
  body.add(paintMesh, trim, screen, new THREE.Mesh(p.rail, CHROME), new THREE.Mesh(p.nav, NAV));
  const wakeMat = new THREE.MeshBasicMaterial({ map: wakeTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(9, 22).rotateX(-Math.PI / 2).translate(0, 0, -11), wakeMat);
  wake.position.set(0, 0.06, -3.6);
  wake.renderOrder = 2;
  group.add(wake);
  const prop = new THREE.Group();
  prop.position.set(0, 0.1, -3.8);
  body.add(prop);
  return { group, body, wheels: [], extras: { wake, wakeMat, prop }, paint, paintMesh };
}

// How the hull sits on the water this frame: a gentle bob, pitch and roll on the swell.
export function hullPose(car, time) {
  return {
    bob: Math.sin(time * 1.3 + car.id) * 0.06,
    pitch: car.pitch + Math.sin(time * 0.9 + car.id * 2) * 0.02,
    roll: car.roll + Math.sin(time * 1.1 + car.id) * 0.025,
  };
}

// Where the skipper stands: at the console, on the deck.
export const HELM = { back: -0.75, deck: SOLE };

export function syncBoatMesh(car, time) {
  const m = car.mesh;
  const h = hullPose(car, time);
  m.group.position.set(car.x, car.y + h.bob, car.z);
  m.group.rotation.y = car.heading;
  m.body.rotation.set(h.pitch, 0, h.roll);
  const speed = Math.abs(car.forward);
  m.extras.wakeMat.opacity = Math.min(0.85, speed / 22);
  m.extras.wake.scale.set(1, 1, 0.35 + Math.min(1, speed / 30) * 0.65);
  m.extras.wake.visible = speed > 1;
}
