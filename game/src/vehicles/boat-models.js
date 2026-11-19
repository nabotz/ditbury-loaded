// The Riptide 24 in the scene: a painted hull with a raked bow, a white deck, a centre console
// with its windscreen, a bench, a big outboard on the transom, red and green running lights, and
// a foaming wake that grows with speed. It bobs on the swell when moored and rides bow-up when
// it is flying.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { canvasTexture } from '../render/canvas-textures.js';

const TRIM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 });
const GLASS = new THREE.MeshStandardMaterial({ color: '#1d2a36', metalness: 0.6, roughness: 0.08, transparent: true, opacity: 0.7 });
const NAV = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
let parts = null;
let wakeMap = null;

function boatParts() {
  if (parts) return parts;
  const hull = new GeometryBuilder();
  hull.box(0, 0.38, -0.8, 2.5, 0.84, 5.4, '#ffffff');
  const bow = new THREE.ConeGeometry(1, 1, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2).scale(1.77, 0.6, 1.6).translate(0, 0.38, 2.7);
  hull.addGeometry(bow, new THREE.Matrix4(), '#ffffff');
  const trim = new GeometryBuilder();
  trim.box(0, 0.83, -0.6, 2.3, 0.08, 5.0, '#f2efe8');      // deck
  trim.box(0, 0.86, -0.6, 2.56, 0.14, 5.5, '#e8e8e8');     // gunwale rail
  trim.box(0, 1.25, 0.2, 0.95, 0.85, 0.75, '#f5f5f5');     // console
  trim.box(0, 1.1, -2.2, 2.0, 0.45, 0.7, '#2b3a4a');       // bench
  trim.box(0, 0.75, -3.75, 0.55, 1.1, 0.5, '#1c1f24');     // outboard
  trim.box(0, 1.35, -3.8, 0.62, 0.45, 0.62, '#2b2f36');    // cowling
  const nav = new GeometryBuilder();
  nav.box(0.95, 0.95, 1.6, 0.12, 0.1, 0.2, '#2bff7a');
  nav.box(-0.95, 0.95, 1.6, 0.12, 0.1, 0.2, '#ff2a2a');
  nav.box(0, 1.75, 0.2, 0.08, 0.08, 0.08, '#ffffff');
  parts = { hull: hull.build(), trim: trim.build(), nav: nav.build() };
  return parts;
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
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.05), GLASS);
  screen.position.set(0, 1.85, 0.55);
  screen.rotation.x = -0.45;
  body.add(paintMesh, trim, screen, new THREE.Mesh(p.nav, NAV));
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
export const HELM = { back: -0.75, deck: 0.87 };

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
