// The side activities in the city: RICOCHET RICK'S two welded shipping containers on the docks
// (its roof sign is a shop sign), Preston Maddox's paper posters on 24 street walls (torn to
// scraps and a "DRIVERS WERE HERE" tag once Andrei rips them down), a chequered start gantry over
// each street race's grid, and the HUMAN TAXI sign that goes up over Charles's gate after the
// story ends.
import * as THREE from 'three';
import { canvasTexture } from '../render/canvas-textures.js';
import { drawMaddox } from './billboards.js';
import { GUN_SHOP } from './gun-shop-plan.js';
import { planPosters } from '../activities/preston-posters.js';
import { STREET_RACES } from '../activities/street-races.js';
import { ROAD_HALF, CURB_HEIGHT } from './road-network.js';

const POSTER_COPY = [
  { head: 'TRUST THE', big: 'ALGORITHM', foot: 'DitburyOS · relax, we have got this', bg: ['#0f1b3d', '#2b5fd9'] },
  { head: 'PRESTON', big: 'KNOWS BEST', foot: 'Paid for by Friends of Preston Maddox', bg: ['#2a0f0a', '#ff6a3d'] },
  { head: 'DRIVERS ARE', big: 'LEGACY', foot: 'Glide robotaxis: no small talk, ever', bg: ['#06232b', '#13c6c6'] },
];

function posterTexture(copy) {
  return canvasTexture(256, 360, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, copy.bg[0]);
    g.addColorStop(1, copy.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawMaddox(ctx, w / 2, 150, 0.82);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px Impact, "Arial Black", sans-serif';
    ctx.fillText(copy.head, w / 2, 40);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 44px Impact, "Arial Black", sans-serif';
    ctx.fillText(copy.big, w / 2, 300, w - 16);
    ctx.fillStyle = '#e8eef5';
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillText(copy.foot, w / 2, 336, w - 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }, { repeat: false });
}

// What is left once Andrei has had his go: a strip of the poster, white paper scraps and a tag.
function tornTexture() {
  return canvasTexture(256, 360, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#2b5fd9';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w, 0); ctx.lineTo(w, 30); ctx.lineTo(w * 0.7, 52); ctx.lineTo(w * 0.45, 26); ctx.lineTo(w * 0.2, 60); ctx.lineTo(0, 34);
    ctx.fill();
    ctx.fillStyle = '#efe9dc';
    for (const [x, y, s] of [[30, 300, 34], [200, 320, 28], [120, 340, 22], [222, 90, 18]]) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s, y + 6); ctx.lineTo(x + s * 0.6, y + s); ctx.lineTo(x - 4, y + s * 0.7); ctx.fill();
    }
    ctx.save();
    ctx.translate(w / 2, 190);
    ctx.rotate(-0.18);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4fd8';
    ctx.font = 'bold 40px Impact, sans-serif';
    ctx.fillText('DRIVERS', 0, -10);
    ctx.fillText('WERE HERE', 0, 34);
    ctx.restore();
  }, { repeat: false });
}

function bannerTexture(name) {
  return canvasTexture(1024, 160, (ctx, w, h) => {
    const sq = 20;
    for (let x = 0; x < w; x += sq) for (let y = 0; y < h; y += sq) {
      ctx.fillStyle = ((x + y) / sq) % 2 ? '#111' : '#f5f5f5';
      ctx.fillRect(x, y, sq, sq);
    }
    ctx.fillStyle = '#140a24';
    ctx.fillRect(sq * 2, sq, w - sq * 4, h - sq * 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d9a8ff';
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillText('STREET RACE', w / 2, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px Impact, "Arial Black", sans-serif';
    ctx.fillText(name, w / 2, 122, w - 140);
  }, { repeat: false });
}

function humanTaxiTexture() {
  return canvasTexture(1024, 220, (ctx, w, h) => {
    ctx.fillStyle = '#ffc312';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 40) { ctx.fillStyle = (x / 40) % 2 ? '#111' : '#ffc312'; ctx.fillRect(x, h - 26, 40, 26); }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#141414';
    ctx.font = 'bold 110px Impact, "Arial Black", sans-serif';
    ctx.fillText('HUMAN TAXI', w / 2, 118);
    ctx.font = 'bold 34px "Trebuchet MS", sans-serif';
    ctx.fillText('Drivers who actually talk to you', w / 2, 168);
  }, { repeat: false });
}

function gunShopMesh(glowMats) {
  const s = GUN_SHOP;
  const group = new THREE.Group();
  const half = s.w / 2;
  const ribs = (colour) => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.65, metalness: 0.3 });
  [[-half / 2, s.colour], [half / 2, '#2f6f9f']].forEach(([dx, colour]) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(half - 0.05, s.h, s.d), ribs(colour));
    box.position.set(s.x + dx, s.h / 2, s.z);
    box.castShadow = box.receiveShadow = true;
    group.add(box);
    for (let k = -2; k <= 2; k++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, s.h - 0.2, 0.08), ribs(colour));
      rib.position.set(s.x + dx + k * 1.1, s.h / 2, s.z - s.d / 2 - 0.03);
      group.add(rib);
    }
  });
  // the serving hatch: a dark opening with a lit back wall, a counter and a pegboard of guns
  const hatch = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.3), new THREE.MeshBasicMaterial({ color: '#3a2a1a', toneMapped: false }));
  hatch.position.set(s.x, 1.75, s.z - s.d / 2 - 0.06);
  hatch.rotation.y = Math.PI;
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.12, 0.7), new THREE.MeshStandardMaterial({ color: '#6b4a2e', roughness: 0.8 }));
  counter.position.set(s.x, 1.08, s.z - s.d / 2 - 0.3);
  const peg = canvasTexture(256, 80, (ctx, w, h) => {
    ctx.fillStyle = '#c9a36a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#222';
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(14 + k * 60, 26, 42, 8);
      ctx.fillRect(14 + k * 60, 30, 8, 18);
    }
    ctx.fillStyle = '#8a1f1f';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('NO REFUNDS · NO QUESTIONS', 30, 72);
  }, { repeat: false });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.1), new THREE.MeshBasicMaterial({ map: peg, toneMapped: false }));
  board.position.set(s.x, 1.8, s.z - s.d / 2 - 0.04);
  board.rotation.y = Math.PI;
  glowMats.push(board.material);
  group.add(hatch, counter, board);
  return group;
}

export function buildActivityProps(city) {
  const group = new THREE.Group();
  const glowMats = [];
  group.add(gunShopMesh(glowMats));
  // the posters: one material per design, one for the torn ones
  // 5 cm off the wall: pulled forward in depth too, so they never flicker into the plaster far off
  const onWall = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
  const designs = POSTER_COPY.map((c) => new THREE.MeshStandardMaterial({ map: posterTexture(c), roughness: 0.9, ...onWall }));
  const torn = new THREE.MeshStandardMaterial({ map: tornTexture(), roughness: 0.95, transparent: true, ...onWall });
  const sheet = new THREE.PlaneGeometry(1.25, 1.75);
  const posters = planPosters(city).map((plan) => {
    const mesh = new THREE.Mesh(sheet, designs[plan.design]);
    mesh.position.set(plan.x, plan.y, plan.z);
    mesh.rotation.y = plan.face;
    group.add(mesh);
    return { id: plan.id, mesh, design: designs[plan.design] };
  });
  // a gantry over each race's grid: poles on the kerbs, a chequered banner across the street
  const pole = new THREE.MeshStandardMaterial({ color: '#2a2d33', metalness: 0.6, roughness: 0.4 });
  for (const race of STREET_RACES) {
    const along = race.dir === 'east' || race.dir === 'west';
    const gantry = new THREE.Group();
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6.4, 8), pole);
      p.position.set(0, 3.2, side * (ROAD_HALF + 1.6));
      gantry.add(p);
    }
    const mat = new THREE.MeshBasicMaterial({ map: bannerTexture(race.name), toneMapped: false });
    mat.color.setScalar(0.85);
    glowMats.push(mat);
    // two faces back to back, so the name reads the right way round from both directions
    for (const turn of [-1, 1]) {
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(2 * ROAD_HALF + 3.2, 2.2), mat);
      banner.position.set(turn * 0.02, 5.6, 0);
      banner.rotation.y = turn * Math.PI / 2;
      gantry.add(banner);
    }
    gantry.position.set(race.start.x, CURB_HEIGHT, race.start.z);
    gantry.rotation.y = along ? 0 : Math.PI / 2;
    group.add(gantry);
  }
  // HUMAN TAXI over Charles's gate, once Andrei and Charles open for business
  const gate = city.landmarks.towYard.gate;
  const taxiMat = new THREE.MeshBasicMaterial({ map: humanTaxiTexture(), toneMapped: false });
  taxiMat.color.setScalar(0.85);
  glowMats.push(taxiMat);
  const taxiSign = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.8), taxiMat);
  taxiSign.position.set(gate.x, 4.9, gate.z - 0.4);
  taxiSign.rotation.y = Math.PI;
  taxiSign.visible = false;
  group.add(taxiSign);
  let tornCount = -1;
  return {
    group,
    setNightGlow(glow) { for (const m of glowMats) m.color.setScalar(0.85 + glow * 0.5); },
    // the ids of the posters Andrei has torn down
    setTorn(ids) {
      if (ids.length === tornCount) return;
      tornCount = ids.length;
      for (const p of posters) p.mesh.material = ids.includes(p.id) ? torn : p.design;
    },
    setHumanTaxi(open) { taxiSign.visible = open; },
  };
}
