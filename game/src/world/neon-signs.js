// Sunpier's hotels shout their names in neon from the rooftops: glass tubes on a dark steel frame
// over the street side of every tall beach hotel. Faint coloured letters by day; after dark the
// tubes blaze and the camera's bloom haloes them. Placed from the city plan without drawing on
// its random numbers, so the streets stay exactly where the seed put them.
import * as THREE from 'three';
import { canvasTexture } from '../render/canvas-textures.js';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { CITY_HALF, PITCH, blockCentre } from './road-network.js';

export const HOTEL_SIGNS = [
  { name: 'CORALINA', sub: 'HOTEL · POOL · BAR' },
  { name: 'PINK PELICAN', sub: 'VACANCY' },
  { name: 'MOTEL 4.99', sub: 'RATED BY HUMANS' },
  { name: 'THE SALTWATER', sub: 'OCEAN VIEW (MOSTLY)' },
  { name: 'HOTEL MANGO', sub: 'NO VACANCY' },
  { name: 'CASA LUMEN', sub: 'SUITES BY THE SEA' },
  { name: 'SEAGRAPE INN', sub: 'COLOUR TV · ICE' },
  { name: 'NEON PALMS', sub: 'OPEN ALL NIGHT' },
  { name: 'THE DRIFTWOOD', sub: 'ROBOTAXI-FREE ZONE' },
  { name: 'SUNPIER GRAND', sub: 'SINCE 1961' },
  { name: 'EL TUCAN', sub: 'HOTEL · CANTINA' },
  { name: 'AZUL MOTEL', sub: 'VACANCY' },
];
const TUBES = [['#ff3fa4', '#22e3ff'], ['#22e3ff', '#ffcc33'], ['#ffcc33', '#ff3fa4'], ['#b45cff', '#3dffb0'], ['#3dffb0', '#ff6a3d'], ['#ff6a3d', '#22e3ff']];
const MIN_HEIGHT = 18;

// Tube lettering on a clear background, drawn in three layers: a coloured glow, the tube itself,
// and a hot white core down its middle.
function neonLetters(sign, [main, second]) {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const tube = (text, y, size, colour, maxW) => {
      ctx.font = `bold ${size}px "Trebuchet MS", "Arial Black", sans-serif`;
      ctx.shadowColor = colour;
      ctx.shadowBlur = size * 0.22;
      ctx.strokeStyle = colour;
      ctx.lineWidth = size * 0.11;
      ctx.strokeText(text, w / 2, y, maxW);
      ctx.shadowBlur = 0;
      ctx.lineWidth = size * 0.035;
      ctx.strokeStyle = '#fffaf4';
      ctx.strokeText(text, w / 2, y, maxW);
    };
    tube(sign.name, 150, 136, main, w - 70);
    tube(sign.sub, 226, 52, second, w - 220);
  }, { repeat: false });
}

// The hotels tall enough to carry a sign, each with the side of its block that faces the street.
function signSpots(city) {
  const spots = [];
  for (const b of city.boxes) {
    if (b.style !== 'neon' || b.h < MIN_HEIGHT) continue;
    const cx = blockCentre(Math.floor((b.x + CITY_HALF) / PITCH));
    const cz = blockCentre(Math.floor((b.z + CITY_HALF) / PITCH));
    const dx = b.x - cx;
    const dz = b.z - cz;
    const alongZ = Math.abs(dz) >= Math.abs(dx);
    const nx = alongZ ? 0 : Math.sign(dx);
    const nz = alongZ ? Math.sign(dz) || 1 : 0;
    const span = alongZ ? b.w : b.d;
    const depth = alongZ ? b.d : b.w;
    const w = Math.min(span * 0.88, 24);
    spots.push({
      x: b.x + nx * (depth / 2 - 1.4), z: b.z + nz * (depth / 2 - 1.4), roof: b.y + b.h,
      face: Math.atan2(nx, nz), w, h: w / 4,
    });
  }
  return spots;
}

export function buildNeonSigns(city) {
  const group = new THREE.Group();
  const frames = new GeometryBuilder();
  const materials = [];
  const textures = new Map();
  signSpots(city).forEach((s, n) => {
    const sign = HOTEL_SIGNS[n % HOTEL_SIGNS.length];
    const colours = TUBES[(n * 5) % TUBES.length];
    const key = `${sign.name}|${colours[0]}`;
    if (!textures.has(key)) {
      const mat = new THREE.MeshBasicMaterial({ map: neonLetters(sign, colours), transparent: true, depthWrite: false, toneMapped: false });
      textures.set(key, mat);
      materials.push(mat);
    }
    const y = s.roof + 2.4 + s.h / 2;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), textures.get(key));
    panel.position.set(s.x + Math.sin(s.face) * 0.2, y, s.z + Math.cos(s.face) * 0.2);
    panel.rotation.y = s.face;
    panel.renderOrder = 2;
    group.add(panel);
    // the steel frame behind the tubes and the legs it stands on
    const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, 0, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.face), new THREE.Vector3(1, 1, 1));
    const part = (x, py, w, h, d) => frames.addGeometry(new THREE.BoxGeometry(w, h, d), m.clone().multiply(new THREE.Matrix4().makeTranslation(x, py, -0.15)), '#1a1c22');
    part(0, y, s.w + 0.4, s.h + 0.3, 0.2);
    for (const x of [-s.w * 0.35, s.w * 0.35]) part(x, s.roof + 1.2, 0.25, 2.4, 0.25);
  });
  const frameMesh = new THREE.Mesh(frames.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.5 }));
  frameMesh.castShadow = true;
  group.add(frameMesh);
  return {
    group,
    count: group.children.length - 1,
    // tubes faintly coloured by day, blazing after dark
    setNightGlow(glow) { for (const m of materials) m.color.setScalar(0.85 + glow * 2.1); },
  };
}
