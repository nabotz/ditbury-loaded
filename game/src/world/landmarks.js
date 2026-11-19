// Ditbury's skyline pieces: HYPERFLOP Tower (a twisting glass spire with a glowing crown),
// the Sunpier pier and its neon Ferris wheel, the Harborside gantry cranes and a docked freighter.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { canvasTexture, facadeTextures } from '../render/canvas-textures.js';
import { createLightPools } from '../render/light-pools.js';
import { PIER } from './ground.js';
import { SEA_LEVEL } from './ground.js';

function logoTexture(text, colour) {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = colour;
    ctx.font = 'bold 150px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, h * 0.74, w - 40);
  }, { repeat: false });
}

function hyperflopTower(lm) {
  const group = new THREE.Group();
  const glass = new GeometryBuilder();
  const segs = 14;
  const segH = (lm.height - lm.base) / segs;
  for (let s = 0; s < segs; s++) {
    const size = lm.size - s * 0.75;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(lm.x, lm.base + segH * (s + 0.5), lm.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s * 0.055),
      new THREE.Vector3(size, segH - 0.6, size));
    glass.addGeometry(new THREE.BoxGeometry(1, 1, 1), m, s % 2 ? '#3d5f7f' : '#46698a');
  }
  const tex = facadeTextures('towers', 77);
  tex.map.repeat.set(3, 0.5);
  tex.emissive.repeat.set(3, 0.5);
  const glassMat = new THREE.MeshStandardMaterial({
    vertexColors: true, map: tex.map, emissiveMap: tex.emissive, emissive: new THREE.Color('#bfe8ff'), emissiveIntensity: 0,
    roughness: 0.1, metalness: 0.8, envMapIntensity: 1.3,
  });
  const tower = new THREE.Mesh(glass.build(), glassMat);
  tower.castShadow = tower.receiveShadow = true;
  group.add(tower);
  // crown: a glowing ring, four logo panels and a spire
  const top = lm.height;
  const ringMat = new THREE.MeshBasicMaterial({ color: '#25e7ff', toneMapped: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(lm.size * 0.55, 0.7, 6, 40), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(lm.x, top + 4, lm.z);
  group.add(ring);
  const logo = logoTexture('HYPERFLOP', '#c38bff');
  const logoMat = new THREE.MeshBasicMaterial({ map: logo, toneMapped: false });
  for (let k = 0; k < 4; k++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(lm.size * 0.85, lm.size * 0.21), logoMat);
    const a = k * Math.PI / 2 + (segs - 1) * 0.055;
    const r = (lm.size - (segs - 1) * 0.75) / 2 + 0.1;
    p.position.set(lm.x + Math.sin(a) * r, top - segH * 0.5, lm.z + Math.cos(a) * r);
    p.rotation.y = a;
    group.add(p);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.4, 34, 6), new THREE.MeshStandardMaterial({ color: '#d0d6dc', metalness: 0.8, roughness: 0.3 }));
  spire.position.set(lm.x, top + 17, lm.z);
  group.add(spire);
  // the podium's launch screen
  const screen = canvasTexture(1024, 384, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#1d0b3a');
    g.addColorStop(1, '#0b3a5c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 110px Impact, sans-serif';
    ctx.fillText('DitburyOS', 40, 140);
    ctx.font = 'bold 50px "Trebuchet MS", sans-serif';
    ctx.fillText('LAUNCHING FRIDAY ON SUNPIER BEACH', 40, 230, w - 80);
    ctx.font = 'italic 40px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#9fe7ff';
    ctx.fillText('Your city. Optimised. You are welcome.', 40, 320, w - 80);
  }, { repeat: false });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(40, 15), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }));
  scr.position.set(lm.x, 6.5, lm.z - 26.2);
  scr.rotation.y = Math.PI;
  group.add(scr);
  return {
    group,
    setNightGlow(glow) {
      glassMat.emissiveIntensity = glow * 0.9;
      ringMat.color.setScalar(0.6 + glow).multiply(new THREE.Color('#25e7ff'));
    },
  };
}

function pierAndWheel(lm) {
  const group = new THREE.Group();
  const wood = new GeometryBuilder();
  const len = PIER.z1 - PIER.z0;
  wood.box(PIER.x0 + 7, PIER.y - 0.2, (PIER.z0 + PIER.z1) / 2 + 4, 14, 0.4, len - 8, '#9a7652');
  for (let z = PIER.z0 + 14; z < PIER.z1; z += 8) {
    for (const x of [PIER.x0 + 0.6, PIER.x1 - 0.6]) wood.box(x, (PIER.y + SEA_LEVEL - 2) / 2, z, 0.5, PIER.y - SEA_LEVEL + 2, 0.5, '#6e5238');
  }
  for (const x of [PIER.x0 + 0.15, PIER.x1 - 0.15]) wood.box(x, PIER.y + 0.55, (PIER.z0 + PIER.z1) / 2 + 6, 0.15, 1.1, len - 12, '#f4f1ea');
  const w = lm.wheel;
  wood.box(w.x, w.r / 2 + 2, w.z - 3, 0.8, w.r + 4, 0.8, '#e9e4dc');
  wood.box(w.x, w.r / 2 + 2, w.z + 3, 0.8, w.r + 4, 0.8, '#e9e4dc');
  const base = new THREE.Mesh(wood.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  base.castShadow = base.receiveShadow = true;
  group.add(base);
  // the wheel faces the beach and the city, turning on an axle that runs along the pier
  const mount = new THREE.Group();
  mount.position.set(w.x, w.r + 4, w.z);
  mount.rotation.y = Math.PI / 2;
  const wheel = new THREE.Group();
  mount.add(wheel);
  const rimMat = new THREE.MeshBasicMaterial({ color: '#ff4fb0', toneMapped: false });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(w.r, 0.35, 6, 48), rimMat);
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);
  const spokes = new GeometryBuilder();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(0, Math.sin(a) * w.r / 2, Math.cos(a) * w.r / 2),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -a), new THREE.Vector3(0.15, 0.15, w.r));
    spokes.addGeometry(new THREE.BoxGeometry(1, 1, 1), m, '#f0f0f0');
    const c = new THREE.Matrix4().makeTranslation(0, Math.sin(a) * w.r - 1.2, Math.cos(a) * w.r);
    spokes.addGeometry(new THREE.BoxGeometry(2.2, 1.8, 2), c, ['#ffd23f', '#3ee0ff', '#ff6b9a', '#8bff6b'][k % 4]);
  }
  const spokeMesh = new THREE.Mesh(spokes.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  wheel.add(spokeMesh);
  group.add(mount);
  // chasing bulbs down every spoke, and a string of lamps along both pier rails
  const BULB_COLOURS = ['#ff4fb0', '#ffd23f', '#3ee0ff', '#8bff6b'].map((c) => new THREE.Color(c));
  const bulbMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  const spokeBulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), bulbMat, 16 * 7);
  for (let k = 0, n = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    for (let i = 1; i <= 7; i++, n++) {
      const r = (w.r * i) / 8;
      spokeBulbs.setMatrixAt(n, new THREE.Matrix4().makeTranslation(0, Math.sin(a) * r, Math.cos(a) * r));
      spokeBulbs.setColorAt(n, BULB_COLOURS[0]);
    }
  }
  wheel.add(spokeBulbs);
  const string = [];
  for (let z = PIER.z0 + 8; z < PIER.z1 - 4; z += 3.2) for (const x of [PIER.x0 + 0.15, PIER.x1 - 0.15]) string.push({ x, y: PIER.y + 1.35, z });
  const stringMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
  const stringBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 4), stringMat, string.length);
  string.forEach((s, i) => stringBulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(s.x, s.y, s.z)));
  const deckPools = createLightPools(string.filter((s, i) => i % 4 === 0).map((s) => ({ ...s, x: (PIER.x0 + PIER.x1) / 2, colour: '#ffcf96' })), { radius: 6, colour: '#ffffff', lift: PIER.y + 0.03 });
  group.add(stringBulbs, deckPools.mesh);
  // the arch at the pier's entrance
  const sign = canvasTexture(1024, 200, (ctx, cw, ch) => {
    ctx.fillStyle = '#10213a';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 140px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUNPIER', cw / 2, ch * 0.8);
  }, { repeat: false });
  // a panel each way, so the name reads from the boardwalk and from the pier
  const archMat = new THREE.MeshBasicMaterial({ map: sign, toneMapped: false });
  for (const turn of [0, Math.PI]) {
    const arch = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.8), archMat);
    arch.position.set(PIER.x0 + 7, 6.5, PIER.z0 + 2 + (turn ? -0.02 : 0.02));
    arch.rotation.y = turn;
    group.add(arch);
  }
  for (const x of [PIER.x0, PIER.x1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), new THREE.MeshStandardMaterial({ color: '#10213a' }));
    post.position.set(x, 4, PIER.z0 + 2);
    group.add(post);
  }
  return {
    group,
    update(t) {
      wheel.rotation.x = t * 0.05;
      // the colours chase outwards along the spokes
      const step = Math.floor(t * 3);
      for (let n = 0; n < 16 * 7; n++) spokeBulbs.setColorAt(n, BULB_COLOURS[((n % 7) - step + 4000) % 4]);
      spokeBulbs.instanceColor.needsUpdate = true;
    },
    setNightGlow(glow) {
      bulbMat.color.setScalar(0.45 + glow * 2.2);
      stringMat.color.set('#ffd9a0').multiplyScalar(0.5 + glow * 2.4);
      rimMat.color.set('#ff4fb0').multiplyScalar(0.7 + glow * 1.8);
      deckPools.setStrength(Math.max(0, glow - 0.15) * 0.8);
    },
  };
}

function harbourCranes(cranes, ship) {
  const g = new GeometryBuilder();
  for (const c of cranes) {
    for (const dx of [-11, 11]) {
      g.box(c.x + dx, 14, c.z - 5, 1.2, 28, 1.2, '#f2b51d');
      g.box(c.x + dx, 14, c.z + 5, 1.2, 28, 1.2, '#f2b51d');
      g.box(c.x + dx, 6, c.z, 1, 1, 10, '#d99e14');
    }
    g.box(c.x, 28.5, c.z + 14, 25, 2, 62, '#e63b2e');
    g.box(c.x, 25, c.z + 26, 4, 3, 4, '#2b2f33');
    g.box(c.x, 32, c.z - 8, 3, 6, 3, '#f2b51d');
  }
  // the freighter: hull, bridge and a deck of containers
  const s = ship;
  g.box(s.x, SEA_LEVEL + 3, s.z, s.length, 12, s.beam, '#26323e');
  g.box(s.x, SEA_LEVEL + 9.2, s.z, s.length, 0.6, s.beam, '#b8402e');
  g.box(s.x - s.length / 2 + 14, SEA_LEVEL + 18, s.z, 14, 18, s.beam - 6, '#f0f0f0');
  const colours = ['#c0392b', '#2f6f9f', '#d68a1c', '#3f8f5a', '#7d4fa0', '#1f8a8a'];
  let n = 0;
  for (let x = s.x - s.length / 2 + 30; x < s.x + s.length / 2 - 16; x += 12.6) {
    for (let r = 0; r < 4; r++) {
      const tiers = 1 + ((n * 7 + r * 3) % 3);
      for (let t = 0; t < tiers; t++) g.box(x, SEA_LEVEL + 10.8 + t * 2.6, s.z - 9 + r * 6, 12.2, 2.6, 2.44 * 2.3, colours[(n + r + t) % colours.length]);
    }
    n++;
  }
  const mesh = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function buildLandmarks(city) {
  const group = new THREE.Group();
  const tower = hyperflopTower(city.landmarks.hyperflop);
  const pier = pierAndWheel(city.landmarks.pier);
  group.add(tower.group, pier.group, harbourCranes(city.landmarks.cranes, city.landmarks.ship));
  return {
    group,
    setNightGlow(glow) {
      tower.setNightGlow(glow);
      pier.setNightGlow(glow);
    },
    update: pier.update,
  };
}
