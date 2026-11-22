// The city's parody billboards: Preston Maddox selling DitburyOS, $DITCOIN, HYPERFLOP chips,
// drones and robotaxis, plus the local businesses that survive around them. Painted on canvases
// at load, each with a little art of its own (Preston's grin, a coin chart, a drone, a robotaxi),
// and lit from below by a row of lamps that come on at dusk.
import * as THREE from 'three';
import { canvasTexture } from '../render/canvas-textures.js';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { LEAKED_CHAT } from '../systems/billboard-hack.js';

export const AD_COPY = {
  'maddox-os': { bg: ['#0f1b3d', '#2b5fd9'], head: 'DitburyOS', line: 'The first AI-run city. Relax, we have got this.', sign: 'PRESTON MADDOX, Founder', art: 'maddox' },
  ditcoin: { bg: ['#1a1203', '#e0a400'], head: '$DITCOIN', line: 'Number go up. Questions go away.', sign: 'Not financial advice. Not anything advice.', art: 'chart-up' },
  hyperflop: { bg: ['#14051f', '#9b2cff'], head: 'HYPERFLOP', line: 'Chips so smart they replaced the people who made them.', sign: 'Now hiring: nobody' },
  glide: { bg: ['#06232b', '#13c6c6'], head: 'GLIDE ROBOTAXI', line: 'No driver. No small talk. No refunds.', sign: 'A HYPERFLOP mobility experience', art: 'robotaxi' },
  podcast: { bg: ['#2a0f0a', '#ff6a3d'], head: 'THE MADDOX MINDSET', line: 'Ep. 412: Empathy Is A Legacy Feature', sign: 'Every weekday on Radio Ditbury', art: 'maddox' },
  insurance: { bg: ['#0e2a1a', '#38b26b'], head: 'SUNNY MUTUAL', line: 'We cover everything except what happens.', sign: 'Ditbury since 1987' },
  coconut: { bg: ['#3a1d06', '#ffb347'], head: 'COCO LOCO', line: '$14 coconuts. You are on holiday, stop doing maths.', sign: 'Sunpier Boardwalk' },
  dpd: { bg: ['#1b1b1b', '#ff3d6e'], head: 'DPD', line: 'Ditbury Police. Now 40% drone!', sign: 'Report crime in the DitburyOS app', art: 'drone' },
  'maddox-yacht': { bg: ['#03253a', '#19a7c9'], head: 'PRESTON MADDOX', line: '"I resigned to spend more time with my yacht."', sign: 'Former Chief Vision Officer, HYPERFLOP', art: 'maddox' },
  'drone-patrol': { bg: ['#101418', '#3b5bff'], head: 'DRONE PATROL', line: 'Smile! You are a data point now.', sign: 'DitburyOS: public safety, privately owned', art: 'drone' },
  'ditcoin-dip': { bg: ['#220909', '#ff4d4d'], head: '$DITCOIN', line: 'Down 92%? That is called a discount.', sign: 'Buy the dip. Become the dip.', art: 'chart-down' },
  sprayday: { bg: ['#2a0a2a', '#ff5fa2'], head: 'SPRAYDAY', line: 'Any colour. No questions. Nine minutes.', sign: 'Auto Paint: Old Ditbury and Sunpier' },
  'glide-tip': { bg: ['#06232b', '#1fd6a6'], head: 'GLIDE', line: 'Tip your robotaxi. It remembers.', sign: 'Rated 5.00 stars, by itself', art: 'robotaxi' },
};

// Preston Maddox as a cartoon: silver swoop of hair, tan, very white teeth, a fleece vest.
// A type, not a person: no real face is drawn from. (The launch stage's LED wall uses him too.)
export function drawMaddox(ctx, x, y, s) {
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

// $DITCOIN's chart: a gold coin and a jagged line that only knows one direction.
function drawCoinChart(ctx, x, y, up) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-140, -150, 280, 300);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  for (let k = -100; k <= 100; k += 50) { ctx.beginPath(); ctx.moveTo(-130, k); ctx.lineTo(130, k); ctx.stroke(); }
  const pts = up ? [[-120, 110], [-80, 80], [-55, 95], [-20, 30], [10, 50], [45, -20], [70, 0], [115, -120]]
    : [[-120, -110], [-85, -60], [-60, -80], [-25, -10], [5, -30], [40, 50], [70, 30], [115, 125]];
  ctx.strokeStyle = up ? '#7dff8a' : '#ff6b6b';
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.arc(-60, up ? -70 : 70, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6200';
  ctx.font = 'bold 54px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('$D', -60, (up ? -70 : 70) + 19);
  ctx.restore();
}

// A DitburyOS drone, seen from below: four rotors, red and blue lights, one red camera eye.
function drawDrone(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#d7dde6';
  ctx.lineWidth = 14;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sx * 95, sy * 70); ctx.stroke();
    ctx.fillStyle = 'rgba(220,230,240,0.35)';
    ctx.beginPath(); ctx.ellipse(sx * 95, sy * 70, 62, 16, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#20262e';
  ctx.beginPath(); ctx.ellipse(0, 0, 66, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff2a2a';
  ctx.beginPath(); ctx.arc(0, 8, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff1a1a'; ctx.fillRect(-58, -12, 16, 10);
  ctx.fillStyle = '#2a5bff'; ctx.fillRect(42, -12, 16, 10);
  ctx.restore();
}

// A Glide robotaxi side on: white body, teal stripe, dark glass, the lidar puck on its roof.
function drawRobotaxi(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#f2f5f7';
  ctx.beginPath();
  ctx.moveTo(-140, 40); ctx.lineTo(-135, -5); ctx.lineTo(-70, -15); ctx.lineTo(-35, -60); ctx.lineTo(60, -60);
  ctx.lineTo(100, -15); ctx.lineTo(140, -5); ctx.lineTo(142, 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d2a36';
  ctx.beginPath(); ctx.moveTo(-58, -18); ctx.lineTo(-30, -50); ctx.lineTo(54, -50); ctx.lineTo(84, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#13c6c6'; ctx.fillRect(-138, 8, 280, 10);
  ctx.fillStyle = '#20262e'; ctx.fillRect(-8, -84, 26, 24);
  for (const wx of [-85, 85]) {
    ctx.fillStyle = '#16181c'; ctx.beginPath(); ctx.arc(wx, 42, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9ccd1'; ctx.beginPath(); ctx.arc(wx, 42, 13, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

const AD_ART = {
  maddox: (ctx) => drawMaddox(ctx, 170, 230, 1.35),
  'chart-up': (ctx) => drawCoinChart(ctx, 170, 220, true),
  'chart-down': (ctx) => drawCoinChart(ctx, 170, 220, false),
  drone: (ctx) => drawDrone(ctx, 170, 215),
  robotaxi: (ctx) => drawRobotaxi(ctx, 165, 240),
};

export function adTexture(id) {
  const ad = AD_COPY[id];
  return canvasTexture(1024, 440, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, ad.bg[0]);
    g.addColorStop(1, ad.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    const left = ad.art ? 330 : 60;
    if (ad.art) AD_ART[ad.art](ctx);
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

// What OPEN SOURCE puts on every board in the city: Preston's private chat (LEAKED_CHAT, in
// systems/billboard-hack.js), leaked.
export function leakTexture() {
  return canvasTexture(1024, 440, (ctx, w, h) => {
    ctx.fillStyle = '#1a1d24';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2b2f3a';
    ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = '#c9d1dc';
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.fillText('# founders-only  ·  DitburyOS internal chat', 28, 44, w - 56);
    LEAKED_CHAT.forEach(([who, when, text], i) => {
      const y = 112 + i * 106;
      ctx.fillStyle = who === 'PRESTON MADDOX' ? '#e0a27a' : '#7fb3c4';
      ctx.fillRect(28, y - 34, 56, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
      ctx.fillText(who, 104, y - 8);
      ctx.fillStyle = '#8b95a3';
      ctx.font = '24px "Trebuchet MS", sans-serif';
      ctx.fillText(when, 104 + ctx.measureText(who).width + 70, y - 8);
      ctx.fillStyle = '#f2f5f8';
      ctx.font = `bold ${i === 0 ? 52 : 40}px "Trebuchet MS", sans-serif`;
      ctx.fillText(text, 104, y + 40, w - 140);
    });
    ctx.save();
    ctx.translate(820, 360);
    ctx.rotate(-0.18);
    ctx.strokeStyle = '#ff2a4a';
    ctx.lineWidth = 8;
    ctx.strokeRect(-150, -50, 300, 92);
    ctx.fillStyle = '#ff2a4a';
    ctx.font = 'bold 76px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LEAKED', 0, 24);
    ctx.restore();
  }, { repeat: false });
}

// A DPD WANTED notice for a car (systems/heat-memory.js): the car in its own colour, its model and
// plate, the reward, and the driver as the DPD has him on file.
export function wantedTexture(notice) {
  return canvasTexture(1024, 440, (ctx, w, h) => {
    ctx.fillStyle = '#f3efe2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#14213d';
    ctx.fillRect(0, 0, w, 92);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText('DITBURY POLICE DEPARTMENT', 32, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText('SEEN THIS CAR? CALL 911-DPD · DitburyOS is already watching', 32, 76, w - 64);
    ctx.fillStyle = '#c4122f';
    ctx.font = 'bold 130px Impact, "Arial Black", sans-serif';
    ctx.fillText('WANTED', 32, 220);
    // the car, side on, in its own paint
    ctx.save();
    ctx.translate(560, 150);
    ctx.fillStyle = notice.paint;
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 90); ctx.lineTo(20, 50); ctx.lineTo(120, 40); ctx.lineTo(180, 0); ctx.lineTo(310, 0); ctx.lineTo(370, 44); ctx.lineTo(420, 52); ctx.lineTo(430, 90); ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a2230';
    ctx.fillRect(195, 12, 50, 32);
    ctx.fillRect(255, 12, 50, 32);
    for (const x of [90, 340]) {
      ctx.beginPath();
      ctx.fillStyle = '#111';
      ctx.arc(x, 92, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath();
      ctx.arc(x, 92, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#14213d';
    ctx.font = 'bold 50px Impact, sans-serif';
    ctx.fillText(`${notice.colour} ${notice.model}`, 32, 300, w - 64);
    ctx.font = 'bold 36px "Trebuchet MS", sans-serif';
    ctx.fillText(`PLATE ${notice.plate} · REWARD $${notice.reward.toLocaleString('en-US')}`, 32, 352, w - 64);
    ctx.fillStyle = '#5a5f68';
    ctx.font = 'italic 28px "Trebuchet MS", sans-serif';
    ctx.fillText('The driver: described by witnesses as "rated 4.99".', 32, 400, w - 64);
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
  const lamps = new GeometryBuilder();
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
    // three lamps on arms over the catwalk, tilted up at the ad
    for (const x of [-b.w / 3, 0, b.w / 3]) {
      add(x, b.y - b.h / 2 - 0.15, 1.2, 0.1, 0.5, 0.1, '#2d3136');
      lamps.addGeometry(new THREE.BoxGeometry(0.7, 0.16, 0.3), m.clone().multiply(new THREE.Matrix4().makeTranslation(x, b.y - b.h / 2 + 0.12, 1.25)), '#fff4dc');
    }
  }
  const frames = new THREE.Mesh(frame.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.3 }));
  frames.castShadow = true;
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  group.add(frames, new THREE.Mesh(lamps.build(), lampMat));
  const panels = group.children.filter((c) => c.isGroup).map((p) => p.children[0]);
  let leak = null;
  let leaked = false;
  let notice = null;
  let noticeTex = null;
  // what a board shows: a DPD WANTED notice on every third board while one is up, else the leaked
  // chat after OPEN SOURCE, else its ad
  const refresh = () => {
    city.billboards.forEach((b, i) => {
      const m = panels[i].material;
      const tex = noticeTex && i % 3 === 0 ? noticeTex : leaked ? leak : textures[b.ad];
      if (m.map === tex) return;
      m.map = m.emissiveMap = tex;
      m.needsUpdate = true;
    });
  };
  return {
    group,
    setNightGlow(glow) {
      for (const p of panels) p.material.emissiveIntensity = 0.2 + glow * 1.1;
      lampMat.color.setScalar(0.6 + glow * 2.4);
    },
    // OPEN SOURCE: every board switches to the leaked chat (and back, for a new game)
    setLeaked(on) {
      if (on === leaked) return;
      leaked = on;
      leak ??= leakTexture();
      refresh();
    },
    // a DPD WANTED notice for Andrei's car (systems/heat-memory.js), or null to take it down
    setWantedNotice(n) {
      if (n === notice) return;
      notice = n;
      noticeTex?.dispose();
      noticeTex = n ? wantedTexture(n) : null;
      refresh();
    },
  };
}
