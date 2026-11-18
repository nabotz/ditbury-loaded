// Gunfire you can see, without blood: a bright tracer along each shot, a muzzle flash at the gun,
// and a puff where it lands (golden sparks on a car, pale dust on a wall or the road, a white
// scrap of fabric on a person). Everything is pooled and redrawn from state.shots each frame.
import * as THREE from 'three';
import { canvasTexture } from './canvas-textures.js';

const TRACERS = 40;
const FLASHES = 10;
const PUFFS = 30;
const TRACER_LIFE = 0.07;
const FLASH_LIFE = 0.05;
const PUFF_LIFE = 0.2;
const PUFF_COLOUR = { car: '#ffcf5a', wall: '#d9cbb0', ground: '#d9cbb0', person: '#ffffff' };

function glowTexture() {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,240,190,0.9)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, { repeat: false });
}

export function createCombatEffects(scene) {
  const tracerGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 5, 1, true).translate(0, 0.5, 0);
  const tracerMats = { player: '#fff3b0', police: '#ffb0a0' };
  const tracers = [];
  for (let i = 0; i < TRACERS; i++) {
    const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, toneMapped: false, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    tracers.push(m);
  }
  const glow = glowTexture();
  const sprite = (colour) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.visible = false;
    scene.add(s);
    return s;
  };
  const flashes = Array.from({ length: FLASHES }, () => sprite('#ffd27a'));
  const puffs = Array.from({ length: PUFFS }, () => sprite('#ffffff'));
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();

  return {
    update(state) {
      let t = 0;
      let f = 0;
      let u = 0;
      for (let i = state.shots.length - 1; i >= 0; i--) {
        const s = state.shots[i];
        const age = state.time - s.time;
        if (age > PUFF_LIFE) break;
        dir.set(s.x1 - s.x0, s.y1 - s.y0, s.z1 - s.z0);
        const len = dir.length();
        if (age <= TRACER_LIFE && t < TRACERS && len > 0.5) {
          const m = tracers[t++];
          m.position.set(s.x0, s.y0, s.z0);
          m.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / len));
          m.scale.set(1, len, 1);
          m.material.color.set(tracerMats[s.by]);
          m.material.opacity = 1 - age / TRACER_LIFE * 0.6;
          m.visible = true;
        }
        if (age <= FLASH_LIFE && f < FLASHES) {
          const fl = flashes[f++];
          fl.position.set(s.x0, s.y0, s.z0);
          fl.scale.setScalar(0.55 + (i % 3) * 0.12);
          fl.material.rotation = i * 1.7;
          fl.visible = true;
        }
        if (s.kind !== 'none' && u < PUFFS) {
          const p = puffs[u++];
          const k = age / PUFF_LIFE;
          p.position.set(s.x1, s.y1, s.z1);
          p.scale.setScalar(0.25 + k * 0.6);
          p.material.color.set(PUFF_COLOUR[s.kind] ?? '#ffffff');
          p.material.opacity = 1 - k;
          p.visible = true;
        }
      }
      for (let i = t; i < TRACERS; i++) tracers[i].visible = false;
      for (let i = f; i < FLASHES; i++) flashes[i].visible = false;
      for (let i = u; i < PUFFS; i++) puffs[i].visible = false;
    },
  };
}
