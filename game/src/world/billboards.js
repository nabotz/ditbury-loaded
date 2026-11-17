// The city's parody billboards: Preston Maddox selling DitburyOS, $DITCOIN, HYPERFLOP chips and
// robotaxis, plus the local businesses that survive around them. Painted on canvases at load.
import * as THREE from 'three';
import { canvasTexture } from '../render/canvas-textures.js';
import { GeometryBuilder } from '../render/geometry-builder.js';

export const AD_COPY = {
  'maddox-os': { bg: ['#0f1b3d', '#2b5fd9'], head: 'DitburyOS', line: 'The first AI-run city. Relax, we have got this.', sign: 'PRESTON MADDOX, Founder', face: true },
  ditcoin: { bg: ['#1a1203', '#e0a400'], head: '$DITCOIN', line: 'Number go up. Questions go away.', sign: 'Not financial advice. Not anything advice.' },
  hyperflop: { bg: ['#14051f', '#9b2cff'], head: 'HYPERFLOP', line: 'Chips so smart they replaced the people who made them.', sign: 'Now hiring: nobody' },
  glide: { bg: ['#06232b', '#13c6c6'], head: 'GLIDE ROBOTAXI', line: 'No driver. No small talk. No refunds.', sign: 'A HYPERFLOP mobility experience' },
  podcast: { bg: ['#2a0f0a', '#ff6a3d'], head: 'THE MADDOX MINDSET', line: 'Ep. 412: Empathy Is A Legacy Feature', sign: 'Every weekday on Radio Ditbury', face: true },
  insurance: { bg: ['#0e2a1a', '#38b26b'], head: 'SUNNY MUTUAL', line: 'We cover everything except what happens.', sign: 'Ditbury since 1987' },
  coconut: { bg: ['#3a1d06', '#ffb347'], head: 'COCO LOCO', line: '$14 coconuts. You are on holiday, stop doing maths.', sign: 'Sunpier Boardwalk' },
  dpd: { bg: ['#1b1b1b', '#ff3d6e'], head: 'DPD', line: 'Ditbury Police. Now 40% drone!', sign: 'Report crime in the DitburyOS app' },
};

// Preston Maddox as a cartoon: silver swoop of hair, tan, very white teeth, a fleece vest.
// A type, not a person: no real face is drawn from.
function drawMaddox(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#2d3a4f';
  ctx.beginPath(); ctx.ellipse(0, 150, 120, 70, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#5c6f8a';
  ctx.fillRect(-30, 82, 60, 60);
  ctx.fillStyle = '#e0a27a';
  ctx.beginPath(); ctx.ellipse(0, 20, 58, 72, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d7dbe0';
  ctx.beginPath(); ctx.moveTo(-60, 0); ctx.quadraticCurveTo(-50, -70, 20, -62); ctx.quadraticCurveTo(70, -55, 62, 5);
  ctx.quadraticCurveTo(40, -30, -10, -28); ctx.quadraticCurveTo(-40, -25, -60, 0); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(-36, 8, 24, 7);
  ctx.fillRect(12, 8, 24, 7);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(-30, 48); ctx.quadraticCurveTo(0, 74, 30, 48); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function adTexture(id) {
  const ad = AD_COPY[id];
  return canvasTexture(1024, 440, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, ad.bg[0]);
    g.addColorStop(1, ad.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const left = ad.face ? 330 : 60;
    if (ad.face) drawMaddox(ctx, 170, 230, 1.35);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 96px Impact, "Arial Black", sans-serif';
    ctx.fillText(ad.head, left, 140, w - left - 40);
    ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
    wrap(ctx, ad.line, left, 220, w - left - 50, 52);
    ctx.font = 'italic 30px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(ad.sign, left, h - 40, w - left - 40);
  }, { repeat: false });
}

function wrap(ctx, text, x, y, maxW, lineH) {
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = word; y += lineH; } else line = test;
  }
  ctx.fillText(line, x, y);
}

export function buildBillboards(city) {
  const group = new THREE.Group();
  const frame = new GeometryBuilder();
  const textures = {};
  for (const b of city.billboards) {
    const pivot = new THREE.Group();
    pivot.position.set(b.x, 0, b.z);
    pivot.rotation.y = b.face;
    group.add(pivot);
    textures[b.ad] ??= adTexture(b.ad);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshStandardMaterial({
      map: textures[b.ad], emissiveMap: textures[b.ad], emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.25, roughness: 0.6,
    }));
    panel.position.set(0, b.y, 0.3);
    pivot.add(panel);
    const m = new THREE.Matrix4().compose(pivot.position, pivot.quaternion, new THREE.Vector3(1, 1, 1));
    const add = (x, y, z, w, h, d, c) => {
      const box = new THREE.BoxGeometry(w, h, d);
      frame.addGeometry(box, m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), c);
    };
    add(0, b.y, 0, b.w + 0.6, b.h + 0.6, 0.5, '#2d3136');
    add(-b.w / 3, (b.y - b.h / 2) / 2, -0.2, 0.5, b.y - b.h / 2, 0.5, '#4a4f55');
    add(b.w / 3, (b.y - b.h / 2) / 2, -0.2, 0.5, b.y - b.h / 2, 0.5, '#4a4f55');
    add(0, b.y - b.h / 2 - 0.4, 0.9, b.w, 0.15, 1.2, '#4a4f55');
  }
  const frames = new THREE.Mesh(frame.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.3 }));
  frames.castShadow = true;
  group.add(frames);
  const panels = group.children.filter((c) => c.isGroup).map((p) => p.children[0]);
  return {
    group,
    setNightGlow(glow) { for (const p of panels) p.material.emissiveIntensity = 0.2 + glow * 0.9; },
  };
}
