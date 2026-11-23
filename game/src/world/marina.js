// Sunpier Marina on the water east of the pier: timber pontoons on floats with lamp posts, white
// cabin cruisers in their slips, the SUNPIER MARINA sign, and at the end Preston Maddox's
// superyacht GOLDEN PARACHUTE: four white decks, a gold stripe, dark glass, a radar mast, its name
// in lights on the hull, and party lights strung over the top deck that blaze after dark.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { canvasTexture } from '../render/canvas-textures.js';
import { createLightPools } from '../render/light-pools.js';
import { SEA_LEVEL, YACHT_DECK } from './ground.js';
import { MARINA_WALK } from './marina-plan.js';

// the pontoon decks ride a little under half a metre above the water
const DECK_Y = SEA_LEVEL + 0.45;

function nameBoard(text, sub, colour) {
  return canvasTexture(1024, 200, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = 'bold 120px "Trebuchet MS", "Arial Black", sans-serif';
    ctx.shadowColor = colour;
    ctx.shadowBlur = 22;
    ctx.fillStyle = colour;
    ctx.fillText(text, w / 2, 125, w - 40);
    ctx.shadowBlur = 0;
    ctx.font = 'italic bold 44px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, w / 2, 182, w - 80);
  }, { repeat: false });
}

function pontoons(plan, g) {
  for (const p of plan.pontoons) {
    const w = p.maxX - p.minX;
    const d = p.maxZ - p.minZ;
    const cx = (p.minX + p.maxX) / 2;
    const cz = (p.minZ + p.maxZ) / 2;
    g.box(cx, DECK_Y - 0.12, cz, w, 0.24, d, '#a4815c');
    g.box(cx, DECK_Y - 0.42, cz, w - 0.3, 0.36, d - 0.3, '#d9d6cf'); // floats
  }
  // bollards along the walkway
  for (let x = MARINA_WALK.x0 + 6; x < MARINA_WALK.x1; x += 12) g.box(x, DECK_Y + 0.25, MARINA_WALK.z + 1.3, 0.3, 0.5, 0.3, '#2b2f36');
}

// A white cabin cruiser: hull, cabin, a flybridge and a little mast.
function cabinCruiser(m, g) {
  const along = (dz) => ({ x: m.x + Math.sin(m.heading) * dz, z: m.z + Math.cos(m.heading) * dz });
  const c = along(0);
  g.box(c.x, SEA_LEVEL + 0.5, c.z, 3.4, 1.3, 11, '#f7f7f4');
  g.box(c.x, SEA_LEVEL + 1.05, c.z, 3.45, 0.2, 11.05, '#1f6fb2');
  const cab = along(-0.8);
  g.box(cab.x, SEA_LEVEL + 1.75, cab.z, 2.8, 1.2, 5, '#f2f2ee');
  g.box(cab.x, SEA_LEVEL + 1.8, cab.z, 2.86, 0.45, 4.6, '#1b2430');
  g.box(cab.x, SEA_LEVEL + 2.55, cab.z, 2.2, 0.35, 3, '#e9e9e4');
  g.box(cab.x, SEA_LEVEL + 3.6, cab.z, 0.12, 2, 0.12, '#c9ccd1');
}

// GOLDEN PARACHUTE: long side to the shore, so its name reads from the beach. Her stern is an
// open party deck (YACHT_DECK in ground.js, where people can walk): teak, rails, a bar against
// the saloon and a DJ booth; the three-deck superstructure stands forward of it.
function superyacht(y, g, glass) {
  const L = y.length;
  const B = y.beam;
  const s = SEA_LEVEL;
  const stern = y.x - L / 2;
  const d = YACHT_DECK;
  g.box(y.x, s + 1.4, y.z, L, 3.2, B, '#fbfbf8');                    // hull
  g.box(y.x + L / 2 + 3, s + 1.6, y.z, 6, 2.4, B * 0.7, '#fbfbf8');  // raked bow
  g.box(y.x, s + 2.4, y.z, L + 0.1, 0.35, B + 0.1, '#d9a520');        // gold stripe
  const sx = (d.x1 + y.x + L / 2 - 6) / 2;                              // superstructure centre
  const sl = y.x + L / 2 - 6 - d.x1;
  g.box(sx, s + 4.2, y.z, sl, 2.4, B * 0.92, '#f6f6f2');               // main deck saloon
  g.box(sx - 1, s + 6.5, y.z, sl * 0.74, 2.2, B * 0.82, '#f2f2ee');    // upper deck
  g.box(sx - 2, s + 8.6, y.z, sl * 0.45, 2.0, B * 0.7, '#eeeeea');     // sun deck and bridge
  g.box(sx - 2, s + 11.2, y.z, 0.6, 3.4, 0.6, '#d0d4d8');              // radar mast
  g.box(sx - 2, s + 12.6, y.z, 3.2, 0.3, 0.5, '#d0d4d8');
  glass.box(sx, s + 4.3, y.z, sl + 0.05, 1.0, B * 0.93, '#101820');
  glass.box(sx - 1, s + 6.6, y.z, sl * 0.74 + 0.05, 0.9, B * 0.83, '#101820');
  glass.box(sx - 2, s + 8.7, y.z, sl * 0.45 + 0.05, 0.8, B * 0.71, '#101820');
  g.box(sx - sl * 0.3, s + 7.75, y.z, 4, 0.3, 3.4, '#36c3d6');          // hot tub on the upper deck
  // the party deck: teak, a low rail round the stern, the bar and the DJ booth
  g.box((stern + d.x1) / 2, d.y - 0.04, y.z, d.x1 - stern, 0.1, B - 0.3, '#b07a4a');
  for (const z of [y.z - B / 2 + 0.15, y.z + B / 2 - 0.15]) g.box((stern + d.x1) / 2, d.y + 0.5, z, d.x1 - stern, 1, 0.08, '#e9e4dc');
  g.box(stern + 0.15, d.y + 0.5, y.z, 0.08, 1, B - 0.3, '#e9e4dc');
  g.box(d.x1 - 0.7, d.y + 0.55, y.z - 2.5, 1.2, 1.1, 4.5, '#2b1d14');    // the bar
  g.box(stern + 3, d.y + 0.6, y.z + B / 2 - 1.6, 2.4, 1.2, 1.4, '#14141c'); // the DJ booth
  g.box(stern + 3, d.y + 1.25, y.z + B / 2 - 1.6, 2.5, 0.08, 1.5, '#ff3fa4');
}

export function buildMarina(city) {
  const plan = city.marina;
  const group = new THREE.Group();
  const g = new GeometryBuilder();
  const glass = new GeometryBuilder();
  pontoons(plan, g);
  for (const m of plan.moored) cabinCruiser(m, g);
  superyacht(plan.yacht, g, glass);
  // lamp posts along the walkway
  const lamps = [];
  for (let x = MARINA_WALK.x0 + 12; x < MARINA_WALK.x1; x += 24) {
    g.box(x, DECK_Y + 1.6, MARINA_WALK.z - 1.2, 0.16, 3.2, 0.16, '#2b2f36');
    lamps.push({ x, y: DECK_Y + 3.25, z: MARINA_WALK.z - 1.2 });
  }
  g.box(MARINA_WALK.x0 + 2, DECK_Y + 2.3, MARINA_WALK.z - 1.5, 0.3, 4.6, 0.3, '#2b2f36'); // the sign's post
  const mesh =new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }));
  mesh.castShadow = mesh.receiveShadow = true;
  const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.7, emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0 });
  group.add(mesh, new THREE.Mesh(glass.build(), glassMat));
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff1c8', toneMapped: false });
  const bulbGeo = new THREE.SphereGeometry(0.2, 6, 4);
  for (const l of lamps) {
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(l.x, l.y, l.z);
    group.add(bulb);
  }
  const pools = createLightPools(lamps.map((l) => ({ ...l, colour: '#ffcf96' })), { radius: 7, colour: '#ffffff', lift: DECK_Y + 0.02 });
  group.add(pools.mesh);
  // party lights strung over the yacht's top decks
  const y = plan.yacht;
  const partyMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const party = new GeometryBuilder();
  const colours = ['#ff3fa4', '#ffd23f', '#22e3ff', '#b45cff'];
  for (let i = 0; i < 34; i++) {
    const x = y.x - y.length * 0.42 + (i / 33) * y.length * 0.8;
    party.box(x, SEA_LEVEL + 10.2 + Math.sin((i / 33) * Math.PI * 3) * 0.5, y.z - y.beam * 0.5, 0.3, 0.3, 0.3, colours[i % 4]);
    party.box(x, SEA_LEVEL + 10.2 + Math.cos((i / 33) * Math.PI * 3) * 0.5, y.z + y.beam * 0.5, 0.3, 0.3, 0.3, colours[(i + 2) % 4]);
  }
  group.add(new THREE.Mesh(party.build(), partyMat));
  // the name in lights on the shore side of the hull, and the marina's sign
  const nameMat = new THREE.MeshBasicMaterial({ map: nameBoard(y.name, 'Preston Maddox · Port of Ditbury', '#ffd23f'), transparent: true, depthWrite: false, toneMapped: false });
  const name = new THREE.Mesh(new THREE.PlaneGeometry(26, 5), nameMat);
  name.position.set(y.x + 4, SEA_LEVEL + 1.6, y.z - y.beam / 2 - 0.08);
  name.rotation.y = Math.PI;
  group.add(name);
  const signMat = new THREE.MeshBasicMaterial({ map: nameBoard('SUNPIER MARINA', 'Berths · Fuel · Yacht club (members only)', '#22e3ff'), transparent: true, depthWrite: false, toneMapped: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.8), signMat);
  sign.position.set(MARINA_WALK.x0 + 8, DECK_Y + 4.6, MARINA_WALK.z - 1.7);
  sign.rotation.y = Math.PI;
  group.add(sign);
  return {
    group,
    setNightGlow(glow) {
      bulbMat.color.set('#fff1c8').multiplyScalar(0.5 + glow * 2.4);
      partyMat.color.setScalar(0.6 + glow * 2.2);
      nameMat.color.setScalar(0.8 + glow * 1.6);
      signMat.color.setScalar(0.8 + glow * 1.6);
      glassMat.emissiveIntensity = glow * 0.7;
      pools.setStrength(Math.max(0, glow - 0.15) * 0.8);
    },
  };
}
