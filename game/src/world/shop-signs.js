// Painted signs over Ditbury's shop fronts and gates (SprayDay Auto Paint, DPD Precinct 4 and its
// impound lot): a lit panel with the name and a smaller line under it, on a dark backing board.
import * as THREE from 'three';
import { canvasTexture } from '../render/canvas-textures.js';

function signTexture(s) {
  return canvasTexture(1024, Math.round(1024 * (s.h / s.w)), (ctx, w, h) => {
    ctx.fillStyle = s.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = s.colour;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = s.colour;
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.round(h * 0.46)}px Impact, "Arial Black", sans-serif`;
    ctx.fillText(s.text, w / 2, h * 0.58, w - 60);
    ctx.fillStyle = '#e8eef5';
    ctx.font = `bold ${Math.round(h * 0.17)}px "Trebuchet MS", sans-serif`;
    ctx.fillText(s.sub, w / 2, h * 0.84, w - 60);
  }, { repeat: false });
}

export function buildShopSigns(city) {
  const group = new THREE.Group();
  const materials = [];
  const board = new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.7 });
  for (const s of city.signs) {
    const mat = new THREE.MeshBasicMaterial({ map: signTexture(s), toneMapped: false });
    mat.color.setScalar(0.85);
    materials.push(mat);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.3, s.h + 0.3, 0.2), board);
    const sign = new THREE.Group();
    panel.position.z = 0.11;
    sign.add(back, panel);
    sign.position.set(s.x, s.y, s.z);
    sign.rotation.y = s.face;
    group.add(sign);
  }
  return {
    group,
    // the panels light up after dark
    setNightGlow(glow) { for (const m of materials) m.color.setScalar(0.85 + glow * 0.5); },
  };
}
