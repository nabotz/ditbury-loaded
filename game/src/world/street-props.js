// Instanced street furniture: palms, street lights (with pools and cones of light after dark)
// and the traffic signals whose lamps follow the road network's signal phases. Thousands of
// objects, a few draw calls.
import * as THREE from 'three';
import { GeometryBuilder, at } from '../render/geometry-builder.js';
import { createLightPools, createLightCones } from '../render/light-pools.js';
import { BLOCK_HALF, ROAD_HALF, CURB_HEIGHT, BLOCKS, LOT_HALF, roadCoord, exitsFrom, signalState, COAST_Z } from './road-network.js';
import { districtAt } from './districts.js';

// Downtown has cold white LED lamps; the rest of Ditbury still burns warm sodium.
const LAMP_TINT = { downtown: '#dfe9ff', sunpier: '#ffc4a0' };
const lampTint = (x, z) => LAMP_TINT[districtAt(x, z).id] ?? '#ffc27a';

function palmGeometry() {
  const g = new GeometryBuilder();
  const segs = 7;
  const height = 8.5;
  for (let s = 0; s < segs; s++) {
    const t0 = s / segs;
    const t1 = (s + 1) / segs;
    const r = 0.26 - t0 * 0.1;
    const cyl = new THREE.CylinderGeometry(r - 0.015, r, height / segs + 0.02, 7, 1, true);
    const bend = (t) => t * t * 1.2;
    const m = new THREE.Matrix4().makeTranslation(bend((t0 + t1) / 2), height * (t0 + t1) / 2, 0);
    g.addGeometry(cyl, m, s % 2 ? '#8a6a4a' : '#7a5c40');
  }
  const crown = { x: 1.2, y: height };
  for (let f = 0; f < 9; f++) {
    const ang = (f / 9) * Math.PI * 2 + (f % 2) * 0.2;
    const len = 4.2 + (f % 3) * 0.5;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const steps = 5;
    let prevL = null;
    let prevR = null;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const reach = t * len;
      const drop = t * t * 2.4 - t * 0.4;
      const width = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.75 + 0.05;
      const cx = crown.x + dx * reach;
      const cz = dz * reach;
      const cy = crown.y - drop;
      const L = [cx - dz * width, cy, cz + dx * width];
      const R = [cx + dz * width, cy - 0.15, cz - dx * width];
      if (prevL) {
        const colour = f % 2 ? '#3f8f3a' : '#4fa043';
        g.quad(prevL, prevR, R, L, [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], colour);
      }
      prevL = L;
      prevR = R;
    }
  }
  const nut = new THREE.SphereGeometry(0.22, 6, 4);
  for (const [x, z] of [[0.25, 0.2], [-0.1, -0.25], [0.3, -0.15]]) g.addGeometry(nut, new THREE.Matrix4().makeTranslation(crown.x + x, crown.y - 0.35, z), '#6b4a22');
  return g.build();
}

function streetLightGeometry() {
  const g = new GeometryBuilder();
  g.addGeometry(new THREE.CylinderGeometry(0.09, 0.13, 7.4, 6), new THREE.Matrix4().makeTranslation(0, 3.7, 0), '#3d4247');
  g.box(-1.1, 7.25, 0, 2.3, 0.12, 0.12, '#3d4247');
  g.box(-2.2, 7.15, 0, 0.7, 0.18, 0.32, '#2c3035');
  return g.build();
}

function signalGeometry() {
  const g = new GeometryBuilder();
  g.addGeometry(new THREE.CylinderGeometry(0.12, 0.15, 6, 6), new THREE.Matrix4().makeTranslation(0, 3, 0), '#2e3236');
  g.box(-2.6, 5.8, 0, 5.2, 0.16, 0.16, '#2e3236');
  g.box(-4.4, 5.1, 0.1, 0.45, 1.35, 0.4, '#1d2023');
  g.box(-4.4, 5.1, 0.32, 0.6, 1.5, 0.05, '#e8c22a');
  return g.build();
}

export function buildStreetProps(city) {
  const group = new THREE.Group();
  const m4 = new THREE.Matrix4();

  // palms
  const palmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const palms = new THREE.InstancedMesh(palmGeometry(), palmMat, city.palms.length);
  city.palms.forEach((p, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.lean * 0.3, p.turn, p.lean * 0.2));
    m4.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.scale, p.scale, p.scale));
    palms.setMatrixAt(i, m4);
  });
  palms.castShadow = true;
  palms.name = 'palms';
  group.add(palms);

  // street lights along every curb, arms over the road
  const lights = [];
  for (const b of city.blocks) {
    for (let s = -LOT_HALF + 8; s <= LOT_HALF - 4; s += 24) {
      lights.push([b.cx + s, b.cz - BLOCK_HALF + 0.5, -Math.PI / 2]);
      lights.push([b.cx + s, b.cz + BLOCK_HALF - 0.5, Math.PI / 2]);
      lights.push([b.cx - BLOCK_HALF + 0.5, b.cz + s, 0]);
      lights.push([b.cx + BLOCK_HALF - 0.5, b.cz + s, Math.PI]);
    }
  }
  for (let x = 12; x < 560; x += 30) lights.push([x, COAST_Z + 1, -Math.PI / 2]);
  const poleMesh = new THREE.InstancedMesh(streetLightGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 }), lights.length);
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff1c8', toneMapped: false });
  const lampMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.08, 0.28), lampMat, lights.length);
  const heads = [];
  lights.forEach(([x, z, ry], i) => {
    const y = CURB_HEIGHT;
    poleMesh.setMatrixAt(i, at(x, y, z, ry));
    const local = new THREE.Vector3(-2.2, 7.04, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
    lampMesh.setMatrixAt(i, at(x + local.x, y + local.y, z + local.z, ry));
    heads.push({ x: x + local.x, y: y + local.y - 0.05, z: z + local.z, colour: lampTint(x, z) });
  });
  poleMesh.castShadow = true;
  const pools = createLightPools(heads, { radius: 8.5, colour: '#ffffff' });
  const cones = createLightCones(heads, { height: 7, radius: 3.6, colour: '#ffffff' });
  group.add(poleMesh, lampMesh, pools.mesh, cones.mesh);

  // one signal per arm of every crossing, on the near right corner of the approaching lanes
  const signals = [];
  for (let m = 0; m <= BLOCKS; m++) {
    for (let k = 0; k <= BLOCKS; k++) {
      for (const d of exitsFrom(k, m)) {
        const s = { x: d.z, z: -d.x };
        const cx = roadCoord(k) + d.x * (ROAD_HALF + 1.2) + s.x * (ROAD_HALF + 1.2);
        const cz = roadCoord(m) + d.z * (ROAD_HALF + 1.2) + s.z * (ROAD_HALF + 1.2);
        // local -x of the signal geometry must point across the lanes (towards -s)
        const ry = Math.atan2(d.x, d.z);
        signals.push({ k, m, axis: d.axis, x: cx, z: cz, ry });
      }
    }
  }
  const signalMesh = new THREE.InstancedMesh(signalGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), signals.length);
  const bulbMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.34, 0.12), new THREE.MeshBasicMaterial({ toneMapped: false }), signals.length);
  const colours = { green: new THREE.Color('#2bff7a'), amber: new THREE.Color('#ffb21f'), red: new THREE.Color('#ff2a2a') };
  const lift = { red: 0.42, amber: 0, green: -0.42 };
  signals.forEach((s, i) => {
    signalMesh.setMatrixAt(i, at(s.x, CURB_HEIGHT, s.z, s.ry));
    bulbMesh.setColorAt(i, colours.red);
  });
  signalMesh.castShadow = true;
  group.add(signalMesh, bulbMesh);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();

  return {
    group,
    signals,
    setNightGlow(glow) {
      lampMat.color.setScalar(0.35 + glow * 2.6);
      const dark = Math.max(0, glow - 0.15) / 0.85; // lamps switch on as the sun goes down
      pools.setStrength(dark * 0.3);
      cones.setStrength(dark * 0.05);
    },
    updateSignals(t) {
      signals.forEach((s, i) => {
        const state = signalState(s.k, s.m, s.axis, t);
        v.set(-4.4, 5.1 + lift[state], 0.38).applyAxisAngle(yAxis, s.ry);
        bulbMesh.setMatrixAt(i, at(s.x + v.x, CURB_HEIGHT + v.y, s.z + v.z, s.ry));
        bulbMesh.setColorAt(i, colours[state]);
      });
      bulbMesh.instanceMatrix.needsUpdate = true;
      bulbMesh.instanceColor.needsUpdate = true;
    },
  };
}
