// Markings painted on Ditbury's cars as canvas textures: the DPD's navy door panels and boot
// band on a white Interceptor, the DitCab roof sign and checker stripe, Glide's side banner and
// the roof sign that says GLIDE until it says RECALCULATING, HYPERFLOP's Ghost decals, and the
// Bay State number plates every car carries. All drawn once and shared.
import { canvasTexture } from '../render/canvas-textures.js';

let liveries = null;

export function carLiveries() {
  liveries ??= {
    // a DPD Interceptor's door panel: navy with a gold star, the force and its joke
    dpdDoor: canvasTexture(1024, 256, (ctx, w, h) => {
      ctx.fillStyle = '#16213e'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e8c34a'; ctx.fillRect(0, h - 22, w, 10);
      star(ctx, 112, 112, 74, '#e8c34a');
      ctx.fillStyle = '#16213e'; ctx.font = 'bold 44px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('D', 112, 128);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 150px Impact, sans-serif'; ctx.fillText('DPD', 220, 165);
      ctx.font = 'bold 44px "Trebuchet MS", sans-serif'; ctx.fillText('DITBURY POLICE', 530, 104);
      ctx.fillStyle = '#9fb3d9'; ctx.font = 'italic bold 34px "Trebuchet MS", sans-serif'; ctx.fillText('now 40% drone', 530, 158);
    }, { repeat: false }),
    // the band across an Interceptor's boot, the view most drivers get of one
    dpdBoot: canvasTexture(512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#16213e'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 64px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DPD', w / 2, 70);
      ctx.font = 'bold 22px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left'; ctx.fillText('UNIT', 14, 58); ctx.textAlign = 'right'; ctx.fillText('CODE 4', w - 14, 58);
    }, { repeat: false }),
    cab: canvasTexture(256, 64, (ctx, w) => {
      ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, w, 64);
      ctx.fillStyle = '#ffc312'; ctx.font = 'bold 44px Impact, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DitCab', w / 2, 48);
    }, { repeat: false }),
    cabSide: canvasTexture(512, 64, (ctx, w, h) => {
      for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#111111' : '#ffc312'; ctx.fillRect(i * 16, j * 16, 16, 16); }
      ctx.fillStyle = '#111111'; ctx.font = 'bold 28px Impact, sans-serif'; ctx.fillText('DitCab · 555-RIDE · a human at the wheel', 8, 60);
    }, { repeat: false }),
    glide: roofSign('GLIDE', '#13c6c6'),
    recalculating: roofSign('RECALCULATING', '#ffb02e'),
    glideSide: canvasTexture(512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#13c6c6'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#05232b'; ctx.font = 'bold 60px Impact, sans-serif'; ctx.fillText('GLIDE', 18, 70);
      ctx.font = 'bold 24px "Trebuchet MS", sans-serif'; ctx.fillText('no driver, no small talk', 200, 58);
    }, { repeat: false }),
    // the Ghost's flank: its maker in white and its name in cyan on the black paint, a cyan rule under them
    ghostSide: canvasTexture(512, 96, (ctx, w, h) => {
      ctx.fillStyle = '#1b1f26'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#eef3f8'; ctx.font = 'bold 54px Impact, sans-serif'; ctx.fillText('HYPERFLOP', 14, 64);
      ctx.fillStyle = '#22e3ff'; ctx.fillText('GHOST', 320, 64);
      ctx.fillRect(14, 78, w - 28, 5);
    }, { repeat: false }),
    plates: PLATE_TEXT.map((text) => plate(text)),
    dpdPlate: plate('DPD 07', '#16213e'),
  };
  return liveries;
}

// Plates in the city's format (systems/heat-memory.js plateOf): a few shared by passing traffic,
// and the exact one on whatever Andrei is driving, the plate the DPD's notices print.
const PLATE_TEXT = ['DTB 482-K', 'DTB 117-C', 'DTB 905-R', 'DTB 263-W', 'DTB 731-F', 'DTB 358-M', 'DTB 649-T', 'DTB 824-B'];
const ownPlates = new Map();
export function plateTexture(text) {
  if (!ownPlates.has(text)) {
    // a handful are kept; the oldest is let go (three.js uploads it again if it is still on a car)
    if (ownPlates.size >= 12) { const [old, tex] = ownPlates.entries().next().value; tex.dispose(); ownPlates.delete(old); }
    ownPlates.set(text, plate(text));
  }
  return ownPlates.get(text);
}

function plate(text, ink = '#1b2a6b') {
  return canvasTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f7f4e8'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = '#e0752d'; ctx.font = 'bold 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DITBURY · BAY STATE', w / 2, 17);
    ctx.fillStyle = ink; ctx.font = 'bold 40px "Arial Black", Impact, sans-serif'; ctx.fillText(text, w / 2, 56, w - 20);
  }, { repeat: false });
}

function roofSign(text, colour) {
  return canvasTexture(512, 96, (ctx, w) => {
    ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, w, 96);
    ctx.fillStyle = colour; ctx.font = 'bold 66px Impact, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, 72, w - 24);
  }, { repeat: false });
}

function star(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  ctx.closePath();
  ctx.fill();
}
