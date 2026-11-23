// The DitburyOS core cage at the foot of HYPERFLOP Tower (plan in core-plan.js): chain-link fence
// on posts, rows of black server racks with cyan status lights, the core pylon glowing magenta
// against the podium wall, its keycard console, and a sign over the gate. After KILL SWITCH the
// pylon and the rack lights are dead for the rest of the game.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { canvasTexture } from '../render/canvas-textures.js';
import { createLightPools } from '../render/light-pools.js';
import { CURB_HEIGHT } from './road-network.js';

// The sign over the gate: the name in magenta, the house joke under it in white.
function gateSign() {
  return canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#0d0f16';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff3fd8';
    ctx.font = 'bold 96px Impact, "Arial Black", sans-serif';
    ctx.fillText('DitburyOS CORE', 36, 112, w - 72);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
    ctx.fillText('AUTHORISED HUMANS ONLY (THERE ARE NONE)', 36, 190, w - 72);
  }, { repeat: false });
}

function consoleScreen(dead) {
  return canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = dead ? '#0b2a8f' : '#120424';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
    ctx.fillText(dead ? 'DitburyOS: OFF' : 'DitburyOS CORE', 24, 70, w - 48);
    ctx.font = '30px "Trebuchet MS", sans-serif';
    ctx.fillStyle = dead ? '#ffffff' : '#ff9ae8';
    ctx.fillText(dead ? 'The city is yours again.' : 'INSERT MASTER KEYCARD', 24, 140, w - 48);
    ctx.fillText(dead ? 'Good luck with that.' : 'KILL SWITCH: DISABLED', 24, 190, w - 48);
  }, { repeat: false });
}

export function buildDitburyCore(core) {
  const { x0, x1, z0, z1, fence } = core.cage;
  const y0 = CURB_HEIGHT;
  const group = new THREE.Group();
  const g = new GeometryBuilder();
  // fence posts every two metres, top and bottom rails; the gate gap stays open
  const posts = [];
  for (let z = z0; z <= z1 + 0.01; z += 2) if (Math.abs(z - core.gate.z) >= core.gate.half - 0.01) posts.push([x1, z]);
  for (let x = x0 + 2; x < x1; x += 2) posts.push([x, z0], [x, z1]);
  for (const [x, z] of posts) g.box(x, y0 + fence / 2, z, 0.12, fence, 0.12, '#8d949b');
  const rails = [
    [x1, (z0 + core.gate.z - core.gate.half) / 2, 0.08, core.gate.z - core.gate.half - z0],
    [x1, (z1 + core.gate.z + core.gate.half) / 2, 0.08, z1 - core.gate.z - core.gate.half],
    [(x0 + x1) / 2, z0, x1 - x0, 0.08], [(x0 + x1) / 2, z1, x1 - x0, 0.08],
  ];
  for (const [x, z, w, d] of rails) for (const y of [0.15, fence - 0.05]) g.box(x, y0 + y, z, w, 0.08, d, '#8d949b');
  // the racks and their status lights, the pylon's plinth, the console
  const lights = new GeometryBuilder();
  for (const r of core.racks) {
    g.box(r.x, y0 + r.h / 2, r.z, r.w, r.h, r.d, '#15171d');
    for (let k = 0; k < 6; k++) for (const side of [-1, 1]) lights.box(r.x - r.w / 2 + 0.5 + k * 0.9, y0 + 0.5 + (k % 3) * 0.55, r.z + side * (r.d / 2 + 0.01), 0.35, 0.06, 0.02, k % 4 ? '#22e3ff' : '#3dffb0');
  }
  g.box(core.pylon.x, y0 + 0.3, core.pylon.z, 1.8, 0.6, 1.8, '#2b2f38');
  g.box(core.console.x, y0 + 0.55, core.console.z, 0.6, 1.1, 1.4, '#2b2f38');
  const mesh = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 }));
  mesh.castShadow = mesh.receiveShadow = true;
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  group.add(mesh, new THREE.Mesh(lights.build(), lightMat));
  // chain link: see-through panels between the posts
  const meshMat = new THREE.MeshBasicMaterial({ color: '#aab3bb', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  const panels = [
    [x1, (z0 + core.gate.z - core.gate.half) / 2, core.gate.z - core.gate.half - z0, Math.PI / 2],
    [x1, (z1 + core.gate.z + core.gate.half) / 2, z1 - core.gate.z - core.gate.half, Math.PI / 2],
    [(x0 + x1) / 2, z0, x1 - x0, 0], [(x0 + x1) / 2, z1, x1 - x0, 0],
  ];
  for (const [x, z, len, turn] of panels) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(len, fence - 0.2), meshMat);
    p.position.set(x, y0 + fence / 2, z);
    p.rotation.y = turn;
    group.add(p);
  }
  // the core: a glowing column against the podium, a ring round its middle
  const coreMat = new THREE.MeshBasicMaterial({ color: '#ff3fd8', toneMapped: false });
  const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 6, 12), coreMat);
  pylon.position.set(core.pylon.x, y0 + 3.6, core.pylon.z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 6, 24), coreMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(core.pylon.x, y0 + 3.2, core.pylon.z);
  group.add(pylon, ring);
  const screens = { live: consoleScreen(false), dead: consoleScreen(true) };
  const screenMat = new THREE.MeshBasicMaterial({ map: screens.live, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), screenMat);
  screen.position.set(core.console.x + 0.31, y0 + 1.25, core.console.z);
  screen.rotation.y = Math.PI / 2;
  group.add(screen);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: gateSign(), toneMapped: false }));
  sign.position.set(x1 + 0.05, y0 + fence + 1.3, core.gate.z);
  sign.rotation.y = Math.PI / 2;
  group.add(sign);
  const glow = createLightPools([{ x: core.pylon.x + 2.5, z: core.pylon.z, colour: '#ff3fd8' }], { radius: 7, colour: '#ffffff', lift: y0 + 0.03 });
  group.add(glow.mesh);
  let dead = false;
  let night = 0;
  return {
    group,
    setNightGlow(level) {
      night = level;
      glow.setStrength(dead ? 0 : 0.4 + level * 0.8);
      lightMat.color.setScalar(dead ? 0.08 : 0.8 + level * 1.6);
    },
    // KILL SWITCH: the core goes dark and the console says so
    setDead(on) {
      if (on === dead) return;
      dead = on;
      coreMat.color.set(on ? '#2a2c33' : '#ff3fd8');
      screenMat.map = on ? screens.dead : screens.live;
      screenMat.needsUpdate = true;
      this.setNightGlow(night);
    },
  };
}
