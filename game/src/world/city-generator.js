// Generates Ditbury from a seed as plain data: blocks, building boxes, roof details, ground
// patches, palms, billboards, landmarks and the colliders that match them. No three.js here, so
// the same plan feeds the meshes, the collision grid, the minimap and the full-screen map.
import { createRng } from '../core/seeded-rng.js';
import {
  BLOCKS, CITY_HALF, LOT_HALF, BLOCK_HALF, CURB_HEIGHT, COAST_Z, ROAD_HALF, blockCentre, roadCoord,
} from './road-network.js';
import { blockDistrict, DISTRICTS } from './districts.js';
import { planMarina, shipObstacle } from './marina-plan.js';
import { LAUNCH, launchColliders } from './launch-plan.js';
import { YACHT_DECK } from './ground.js';
import { planCore, coreColliders } from './core-plan.js';
import { GUN_SHOP, gunShopColliders, gunShopSign } from './gun-shop-plan.js';

export const LANDMARK_BLOCKS = {
  hyperflop: [5, 4],      // HYPERFLOP Tower, Downtown
  safehouse: [1, 2],      // Andrei's flat, Old Ditbury
  towYard: [2, 9],        // Charles's tow yard and chop shop, Harborside
  plazaTamarind: [2, 1],  // park, Old Ditbury
  foundersGreen: [4, 5],  // park, Downtown
  coconutPark: [7, 2],    // park, Palm Heights
  precinct: [3, 3],       // DPD Precinct 4 and its impound lot
  sprayOld: [3, 1],       // SprayDay Auto Paint, Old Ditbury
  spraySun: [6, 8],       // SprayDay Auto Paint, Sunpier Beach
};

const PALETTES = {
  lowrise: ['#f2a07b', '#f5d5a0', '#9fd3c7', '#f7e08b', '#a7c7e7', '#e8b4c8', '#e0956a', '#fff1d6', '#c9e4a5'],
  towers: ['#6f9fb8', '#7fb3c4', '#8aa4b8', '#9cc4d4', '#5d88a2', '#b7aa8c', '#c8d4dc'],
  industrial: ['#b8b2a6', '#8c9aa3', '#c46a4a', '#7f8f7a', '#d0c7b0', '#9aa6ad'],
  neon: ['#fbe3ec', '#e0f4f6', '#fff4dc', '#f6d5e8', '#d9ecff', '#fde8d0'],
  villas: ['#fbfaf5', '#f3ede0', '#efe6d8', '#f6efe6'],
};
const CONTAINER_COLOURS = ['#c0392b', '#2f6f9f', '#d68a1c', '#3f8f5a', '#7d4fa0', '#b8b8b0', '#1f8a8a'];
const NEON = ['#ff3fa4', '#22e3ff', '#b45cff', '#ffcc33', '#3dffb0'];
const FLOOR = { lowrise: 3.2, towers: 3.6, industrial: 4, neon: 3.2, villas: 3.4 };

export const BILLBOARD_ADS = [
  'maddox-os', 'ditcoin', 'hyperflop', 'glide', 'podcast', 'insurance', 'coconut', 'dpd',
  'maddox-yacht', 'drone-patrol', 'ditcoin-dip', 'sprayday', 'glide-tip',
];
// The beach boulevard's own row of boards on the sand, angled at the traffic each way.
const BOULEVARD_BOARDS = [
  { x: 44, ad: 'maddox-yacht', turn: 1 }, { x: 128, ad: 'ditcoin', turn: -1 }, { x: 232, ad: 'drone-patrol', turn: 1 },
  { x: 372, ad: 'maddox-os', turn: 1 }, { x: 452, ad: 'glide-tip', turn: -1 }, { x: 536, ad: 'coconut', turn: -1 },
];

export function generateCity(seed) {
  const rng = createRng(seed * 7919 + 17);
  const city = {
    seed, blocks: [], boxes: [], roofBoxes: [], flats: [], neon: [], palms: [], billboards: [], signs: [],
    colliders: [], circles: [], landmarks: { sprayShops: [] }, parking: [], pools: [],
  };
  const add = makeAdders(city, rng);

  for (let j = 0; j < BLOCKS; j++) {
    for (let i = 0; i < BLOCKS; i++) {
      const district = blockDistrict(i, j);
      const block = { i, j, cx: blockCentre(i), cz: blockCentre(j), district: district.id, kind: district.style, ground: district.ground, name: null };
      city.blocks.push(block);
      const landmark = Object.entries(LANDMARK_BLOCKS).find(([, [bi, bj]]) => bi === i && bj === j);
      const brng = createRng(seed * 1000 + j * BLOCKS + i + 1);
      if (landmark) buildLandmarkBlock(landmark[0], block, brng, add, city);
      else BLOCK_BUILDERS[district.style](block, brng, add);
    }
  }
  buildShore(city, rng, add);
  placeBillboards(city, rng);
  addCityBounds(city);
  // boats: berths, Sunpier Marina and the hulls a boat must steer round (no random numbers)
  city.marina = planMarina();
  city.marina.obstacles.push(shipObstacle(city.landmarks.ship));
  // the DitburyOS launch stage on the sand (LIVE FIRE) and the core cage at the foot of
  // HYPERFLOP Tower (KILL SWITCH), also without random numbers
  city.landmarks.launch = LAUNCH;
  city.colliders.push(...launchColliders());
  city.landmarks.core = planCore(city.landmarks.hyperflop);
  city.colliders.push(...coreColliders(city.landmarks.core));
  // RICOCHET RICK'S gun shop on the dock apron, also fixed
  city.landmarks.gunShop = GUN_SHOP;
  city.colliders.push(...gunShopColliders());
  city.signs.push(gunShopSign());
  return city;
}

function makeAdders(city, rng) {
  const add = {
    building(x, z, w, d, h, style, color, opts = {}) {
      const y = opts.y ?? CURB_HEIGHT;
      city.boxes.push({ x, z, w, d, y, h, style, color, roof: opts.roof ?? shade(color, 0.82), u0: Math.floor(rng.next() * 8) });
      if (opts.collide !== false && y < 3) add.collider(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h);
    },
    roofBox(x, y, z, w, h, d, color) { city.roofBoxes.push({ x, y, z, w, h, d, color }); },
    solid(x, y, z, w, h, d, color) {
      city.roofBoxes.push({ x, y, z, w, h, d, color });
      add.collider(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y + h / 2);
    },
    flat(x, z, w, d, color, y = CURB_HEIGHT + 0.01) { city.flats.push({ x, z, w, d, color, y }); },
    neon(x, y, z, w, h, d, color) { city.neon.push({ x, y, z, w, h, d, color }); },
    palm(x, z, scale = 1, y = CURB_HEIGHT) {
      city.palms.push({ x, z, y, scale, lean: rng.range(-0.25, 0.25), turn: rng.range(0, Math.PI * 2) });
      city.circles.push({ x, z, r: 0.45 * scale });
    },
    collider(minX, minZ, maxX, maxZ, top = 999) { city.colliders.push({ minX, minZ, maxX, maxZ, top }); },
    parking(x, z, heading, type) { city.parking.push({ x, z, heading, type }); },
  };
  return add;
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return '#' + ((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0');
}

// Splits a lot into parcels, longest side first, never below `min` metres.
function subdivide(rect, min, rng, out = [], depth = 0) {
  const w = rect.x1 - rect.x0;
  const d = rect.z1 - rect.z0;
  const canX = w >= min * 2;
  const canZ = d >= min * 2;
  if ((!canX && !canZ) || (depth > 1 && rng.next() < 0.15)) { out.push(rect); return out; }
  const alongX = canX && (!canZ || w > d || (w === d && rng.next() < 0.5));
  const t = rng.range(0.36, 0.64);
  if (alongX) {
    const s = Math.min(rect.x1 - min, Math.max(rect.x0 + min, rect.x0 + w * t));
    subdivide({ ...rect, x1: s }, min, rng, out, depth + 1);
    subdivide({ ...rect, x0: s }, min, rng, out, depth + 1);
  } else {
    const s = Math.min(rect.z1 - min, Math.max(rect.z0 + min, rect.z0 + d * t));
    subdivide({ ...rect, z1: s }, min, rng, out, depth + 1);
    subdivide({ ...rect, z0: s }, min, rng, out, depth + 1);
  }
  return out;
}

const LOT = { x0: -LOT_HALF, z0: -LOT_HALF, x1: LOT_HALF, z1: LOT_HALF };
const onEdge = (p) => p.x0 <= -LOT_HALF + 0.1 || p.x1 >= LOT_HALF - 0.1 || p.z0 <= -LOT_HALF + 0.1 || p.z1 >= LOT_HALF - 0.1;

// Old Ditbury: two-to-five storey pastel walk-ups with awnings, courtyards and water tanks.
function lowriseBlock(b, rng, add) {
  for (const p of subdivide(LOT, 12, rng)) {
    if (!onEdge(p) && rng.next() < 0.65) {
      add.flat(b.cx + (p.x0 + p.x1) / 2, b.cz + (p.z0 + p.z1) / 2, p.x1 - p.x0 - 2, p.z1 - p.z0 - 2, '#b9a47e');
      if (rng.next() < 0.6) add.palm(b.cx + (p.x0 + p.x1) / 2, b.cz + (p.z0 + p.z1) / 2, rng.range(0.8, 1.1));
      continue;
    }
    const w = p.x1 - p.x0 - 1.2;
    const d = p.z1 - p.z0 - 1.2;
    const x = b.cx + (p.x0 + p.x1) / 2;
    const z = b.cz + (p.z0 + p.z1) / 2;
    const floors = rng.int(2, 5);
    const h = floors * FLOOR.lowrise + 0.6;
    const color = rng.pick(PALETTES.lowrise);
    add.building(x, z, w, d, h, 'lowrise', color, { roof: '#c9b9a3' });
    addParapet(add, x, z, w, d, CURB_HEIGHT + h, shade(color, 0.92));
    if (rng.next() < 0.45) add.roofBox(x + rng.range(-w / 4, w / 4), CURB_HEIGHT + h + 1.2, z + rng.range(-d / 4, d / 4), 2.2, 2.4, 2.2, '#7c6a58');
    if (rng.next() < 0.5) add.roofBox(x - w / 4, CURB_HEIGHT + h + 0.4, z + d / 5, 1.6, 0.8, 1.2, '#b8bcc0');
    addAwning(add, b, p, x, z, w, d, rng);
  }
}

function addParapet(add, x, z, w, d, top, color) {
  add.roofBox(x, top + 0.3, z - d / 2 + 0.15, w, 0.6, 0.3, color);
  add.roofBox(x, top + 0.3, z + d / 2 - 0.15, w, 0.6, 0.3, color);
  add.roofBox(x - w / 2 + 0.15, top + 0.3, z, 0.3, 0.6, d, color);
  add.roofBox(x + w / 2 - 0.15, top + 0.3, z, 0.3, 0.6, d, color);
}

function addAwning(add, b, p, x, z, w, d, rng) {
  if (rng.next() < 0.35) return;
  const colour = rng.pick(['#d64545', '#2f8f83', '#e8a33a', '#3b6fb6', '#f2f2f2']);
  if (p.z0 <= -LOT_HALF + 0.1) add.roofBox(x, CURB_HEIGHT + 3, z - d / 2 - 0.8, w * 0.8, 0.15, 1.6, colour);
  else if (p.z1 >= LOT_HALF - 0.1) add.roofBox(x, CURB_HEIGHT + 3, z + d / 2 + 0.8, w * 0.8, 0.15, 1.6, colour);
  else if (p.x0 <= -LOT_HALF + 0.1) add.roofBox(x - w / 2 - 0.8, CURB_HEIGHT + 3, z, 1.6, 0.15, d * 0.8, colour);
  else if (p.x1 >= LOT_HALF - 0.1) add.roofBox(x + w / 2 + 0.8, CURB_HEIGHT + 3, z, 1.6, 0.15, d * 0.8, colour);
}

// Downtown: glass towers with setbacks, rooftop plant and the odd plaza; taller near HYPERFLOP.
function towerBlock(b, rng, add) {
  const [hi, hj] = LANDMARK_BLOCKS.hyperflop;
  const near = Math.hypot(b.i - hi, b.j - hj);
  for (const p of subdivide(LOT, 20, rng)) {
    const x = b.cx + (p.x0 + p.x1) / 2;
    const z = b.cz + (p.z0 + p.z1) / 2;
    const w = p.x1 - p.x0 - 5;
    const d = p.z1 - p.z0 - 5;
    if (rng.next() < 0.16) {
      add.flat(x, z, w + 3, d + 3, '#c9c4b8');
      add.palm(x - w / 4, z - d / 4, 1.1);
      add.palm(x + w / 4, z + d / 4, 1.1);
      continue;
    }
    const floors = Math.max(6, Math.round(rng.range(10, 44) - near * 4.5));
    const h = floors * FLOOR.towers;
    const color = rng.pick(PALETTES.towers);
    if (h > 45 && rng.next() < 0.75) {
      const h1 = Math.round(h * rng.range(0.45, 0.65) / FLOOR.towers) * FLOOR.towers;
      add.building(x, z, w, d, h1, 'towers', color);
      const inset = rng.range(2.5, 5);
      add.building(x, z, w - inset * 2, d - inset * 2, h - h1, 'towers', shade(color, 1.08), { y: CURB_HEIGHT + h1, collide: false });
      addParapet(add, x, z, w, d, CURB_HEIGHT + h1, '#d8dde0');
    } else {
      add.building(x, z, w, d, h, 'towers', color);
    }
    add.roofBox(x, CURB_HEIGHT + h + 1.5, z, Math.min(10, w * 0.4), 3, Math.min(10, d * 0.4), '#9aa0a6');
    if (rng.next() < 0.4) add.roofBox(x, CURB_HEIGHT + h + 3 + 6, z, 0.4, 12, 0.4, '#d0d4d8');
  }
}

// Harborside: warehouses, container stacks and open yards.
function industrialBlock(b, rng, add) {
  for (const p of subdivide(LOT, 22, rng)) {
    const x = b.cx + (p.x0 + p.x1) / 2;
    const z = b.cz + (p.z0 + p.z1) / 2;
    const w = p.x1 - p.x0 - 3;
    const d = p.z1 - p.z0 - 3;
    const r = rng.next();
    if (r < 0.55) {
      const color = rng.pick(PALETTES.industrial);
      add.building(x, z, w, d, rng.range(8, 14), 'industrial', color, { roof: '#8b9094' });
    } else if (r < 0.85) {
      add.flat(x, z, w + 2, d + 2, '#7d7a74');
      containerRows(add, rng, x, z, w, d, CURB_HEIGHT);
    } else {
      add.flat(x, z, w + 2, d + 2, '#5f6164');
      for (let k = 0; k < 3; k++) add.parking(x - w / 3 + k * (w / 3), z, rng.pick([0, Math.PI]), rng.pick(['van', 'truck', 'sedan']));
    }
  }
}

function containerRows(add, rng, x, z, w, d, y) {
  const along = w > d;
  const L = along ? w : d;
  const rows = Math.max(1, Math.floor((along ? d : w) / 3.4));
  for (let r = 0; r < rows; r++) {
    const off = -((rows - 1) * 3.4) / 2 + r * 3.4;
    let s = -L / 2 + 1;
    while (s + 6.1 < L / 2) {
      const len = rng.next() < 0.5 && s + 12.2 < L / 2 ? 12.2 : 6.1;
      const tiers = rng.int(1, 3);
      const cx = along ? x + s + len / 2 : x + off;
      const cz = along ? z + off : z + s + len / 2;
      for (let t = 0; t < tiers; t++) {
        const colour = rng.pick(CONTAINER_COLOURS);
        const bw = along ? len : 2.44;
        const bd = along ? 2.44 : len;
        if (t === 0) add.solid(cx, y + 1.3, cz, bw, 2.6, bd, colour);
        else add.roofBox(cx, y + 1.3 + t * 2.6, cz, bw, 2.6, bd, colour);
      }
      s += len + rng.range(0.3, 2);
    }
  }
}

// Sunpier Beach: pastel hotels with neon trim, pool decks and palms on every curb.
function neonBlock(b, rng, add) {
  const beachfront = b.j === BLOCKS - 1;
  for (const p of subdivide(LOT, 15, rng)) {
    const x = b.cx + (p.x0 + p.x1) / 2;
    const z = b.cz + (p.z0 + p.z1) / 2;
    const w = p.x1 - p.x0 - 2;
    const d = p.z1 - p.z0 - 2;
    if (!onEdge(p)) {
      add.flat(x, z, w, d, '#f1e6cf');
      add.flat(x, z, w * 0.6, d * 0.5, '#36c3d6', CURB_HEIGHT + 0.02);
      add.palm(x - w / 2 + 1.5, z - d / 2 + 1.5, 1);
      add.palm(x + w / 2 - 1.5, z + d / 2 - 1.5, 1);
      continue;
    }
    const floors = beachfront ? rng.int(8, 16) : rng.int(4, 11);
    const h = floors * FLOOR.neon;
    const color = rng.pick(PALETTES.neon);
    add.building(x, z, w, d, h, 'neon', color, { roof: '#e8e2d8' });
    addParapet(add, x, z, w, d, CURB_HEIGHT + h, color);
    const glow = rng.pick(NEON);
    const top = CURB_HEIGHT + h;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add.neon(x + sx * (w / 2 + 0.06), top / 2, z + sz * (d / 2 + 0.06), 0.25, h - 1, 0.25, glow);
    for (let f = 3; f < floors; f += 3) {
      const y = CURB_HEIGHT + f * FLOOR.neon;
      add.neon(x, y, z - d / 2 - 0.06, w, 0.18, 0.12, glow);
      add.neon(x, y, z + d / 2 + 0.06, w, 0.18, 0.12, glow);
    }
    add.neon(x, top + 1.6, z - d / 2 + 0.4, w * 0.6, 1.4, 0.2, rng.pick(NEON));
  }
  curbPalms(b, add, 18, rng);
}

// Palm Heights: white villas with pools, lawns, hedges and a lot of palms.
function villaBlock(b, rng, add) {
  const sx = rng.range(-4, 4);
  const sz = rng.range(-4, 4);
  const parcels = [
    { x0: -LOT_HALF, z0: -LOT_HALF, x1: sx, z1: sz }, { x0: sx, z0: -LOT_HALF, x1: LOT_HALF, z1: sz },
    { x0: -LOT_HALF, z0: sz, x1: sx, z1: LOT_HALF }, { x0: sx, z0: sz, x1: LOT_HALF, z1: LOT_HALF },
  ];
  for (const p of parcels) {
    const cx = b.cx + (p.x0 + p.x1) / 2;
    const cz = b.cz + (p.z0 + p.z1) / 2;
    const pw = p.x1 - p.x0;
    const pd = p.z1 - p.z0;
    const w = rng.range(12, Math.min(20, pw - 10));
    const d = rng.range(9, Math.min(14, pd - 12));
    const vx = cx + rng.range(-2, 2);
    const vz = cz - pd * 0.12;
    const color = rng.pick(PALETTES.villas);
    add.building(vx, vz, w, d, FLOOR.villas, 'villas', color, { roof: '#e9e4da' });
    if (rng.next() < 0.75) add.building(vx + w * 0.15, vz - 1, w * 0.6, d * 0.7, FLOOR.villas, 'villas', color, { y: CURB_HEIGHT + FLOOR.villas, collide: false, roof: '#e9e4da' });
    add.roofBox(vx, CURB_HEIGHT + FLOOR.villas + 0.1, vz + d / 2 + 1.5, w * 0.7, 0.2, 3, '#d9d3c6');
    add.flat(vx, vz + d / 2 + 6, w * 0.7, 6, '#3fc9e0', CURB_HEIGHT + 0.03);
    add.flat(vx, vz + d / 2 + 6, w * 0.7 + 2, 8, '#efe7d4', CURB_HEIGHT + 0.02);
    // hedges along the street sides, with a gap for the drive
    const hedge = '#3f7d3a';
    if (p.z0 <= -LOT_HALF + 0.1) add.solid(cx - pw / 4, CURB_HEIGHT + 0.6, b.cz + p.z0 + 0.6, pw / 2 - 4, 1.2, 1, hedge);
    if (p.z1 >= LOT_HALF - 0.1) add.solid(cx - pw / 4, CURB_HEIGHT + 0.6, b.cz + p.z1 - 0.6, pw / 2 - 4, 1.2, 1, hedge);
    add.parking(cx + pw / 4, cz + pd * 0.25, rng.next() * Math.PI * 2, rng.pick(['sports', 'sedan', 'sports']));
    for (let k = 0; k < 4; k++) add.palm(cx + rng.range(-pw / 2 + 2, pw / 2 - 2), cz + pd / 2 - rng.range(2, 6), rng.range(0.9, 1.3));
  }
}

function parkBlock(b, rng, add, name) {
  b.ground = '#6fae4f';
  b.name = name;
  add.flat(b.cx, b.cz, 2 * LOT_HALF, 4, '#d8cba8');
  add.flat(b.cx, b.cz, 4, 2 * LOT_HALF, '#d8cba8');
  add.solid(b.cx, CURB_HEIGHT + 0.5, b.cz, 7, 1, 7, '#d9d4c7');
  add.flat(b.cx, b.cz, 5.6, 5.6, '#4fb9d8', CURB_HEIGHT + 1.02);
  for (let k = 0; k < 22; k++) {
    const x = rng.range(-LOT_HALF + 3, LOT_HALF - 3);
    const z = rng.range(-LOT_HALF + 3, LOT_HALF - 3);
    if (Math.abs(x) < 5 || Math.abs(z) < 5) continue;
    add.palm(b.cx + x, b.cz + z, rng.range(0.9, 1.4));
  }
}

function curbPalms(b, add, spacing, rng) {
  for (let s = -LOT_HALF + 6; s <= LOT_HALF - 6; s += spacing) {
    add.palm(b.cx + s, b.cz - BLOCK_HALF + 1.2, rng.range(0.9, 1.15));
    add.palm(b.cx + s, b.cz + BLOCK_HALF - 1.2, rng.range(0.9, 1.15));
  }
}

const BLOCK_BUILDERS = { lowrise: lowriseBlock, towers: towerBlock, industrial: industrialBlock, neon: neonBlock, villas: villaBlock };

function buildLandmarkBlock(name, b, rng, add, city) {
  if (name === 'hyperflop') {
    b.name = 'HYPERFLOP Tower';
    add.flat(b.cx, b.cz, 2 * LOT_HALF, 2 * LOT_HALF, '#cfd3d6');
    add.building(b.cx, b.cz, 52, 52, 12, 'towers', '#4b6f8a');
    city.landmarks.hyperflop = { x: b.cx, z: b.cz, base: CURB_HEIGHT + 12, height: 196, size: 34 };
    for (const [px, pz] of [[-30, -30], [30, -30], [-30, 30], [30, 30]]) add.palm(b.cx + px, b.cz + pz, 1.3);
  } else if (name === 'safehouse') {
    lowriseBlock(b, rng, add);
    city.landmarks.safehouse = { x: b.cx, z: b.cz - BLOCK_HALF + 2, name: "Andrei's flat, 14 Calle Mango" };
  } else if (name === 'towYard') {
    b.name = "Charles's Tow & Salvage";
    add.flat(b.cx, b.cz, 2 * LOT_HALF, 2 * LOT_HALF, '#6e6a63');
    const fence = '#9a9fa3';
    add.solid(b.cx, CURB_HEIGHT + 1.5, b.cz + LOT_HALF, 2 * LOT_HALF, 3, 0.3, fence);
    add.solid(b.cx - LOT_HALF, CURB_HEIGHT + 1.5, b.cz, 0.3, 3, 2 * LOT_HALF, fence);
    add.solid(b.cx + LOT_HALF, CURB_HEIGHT + 1.5, b.cz, 0.3, 3, 2 * LOT_HALF, fence);
    add.solid(b.cx - 22, CURB_HEIGHT + 1.5, b.cz - LOT_HALF, 30, 3, 0.3, fence);
    add.solid(b.cx + 22, CURB_HEIGHT + 1.5, b.cz - LOT_HALF, 30, 3, 0.3, fence);
    add.building(b.cx + 14, b.cz + 22, 34, 18, 8, 'industrial', '#c46a4a', { roof: '#7d8186' });
    add.building(b.cx - 22, b.cz + 24, 18, 14, 6, 'industrial', '#8c9aa3', { roof: '#7d8186' });
    for (let k = 0; k < 5; k++) {
      add.solid(b.cx - 26 + k * 5.5, CURB_HEIGHT + 0.7, b.cz + 4, 2.1, 1.4, 4.4, rng.pick(['#7b4a3a', '#5c6b74', '#8a7b5a', '#4a5a4a']));
      add.roofBox(b.cx - 26 + k * 5.5, CURB_HEIGHT + 2.1, b.cz + 4, 2.0, 1.3, 4.2, rng.pick(['#6b5a4a', '#59636b', '#7a6a4a']));
    }
    city.landmarks.towYard = { x: b.cx, z: b.cz - BLOCK_HALF + 2, gate: { x: b.cx, z: b.cz - LOT_HALF }, garage: { x: b.cx + 14, z: b.cz + 10 }, name: "Charles's Tow & Salvage" };
    add.parking(b.cx + 6, b.cz - 12, Math.PI / 2, 'truck');
  } else if (name === 'plazaTamarind') parkBlock(b, rng, add, 'Plaza Tamarind');
  else if (name === 'foundersGreen') parkBlock(b, rng, add, 'Founders Green');
  else if (name === 'coconutPark') parkBlock(b, rng, add, 'Coconut Hill Park');
  else if (name === 'precinct') precinctBlock(b, rng, add, city);
  else if (name === 'sprayOld') sprayDayBlock(b, rng, add, city, 'SprayDay Old Ditbury', '#2ec4b6', PALETTES.lowrise);
  else if (name === 'spraySun') sprayDayBlock(b, rng, add, city, 'SprayDay Sunpier', '#ff5fa2', PALETTES.neon);
}

// DPD Precinct 4: the station house on the north half, the impound lot on the south half behind
// a fence, its gate on the street where BOOKED prisoners walk out.
function precinctBlock(b, rng, add, city) {
  b.name = 'DPD Precinct 4';
  add.building(b.cx, b.cz - 18, 66, 34, 12, 'towers', '#5f7d99', { roof: '#4a5d70' });
  add.flat(b.cx, b.cz + 19, 70, 36, '#6b6d70');
  const fence = '#8f979e';
  const y = CURB_HEIGHT + 1.25;
  add.solid(b.cx - 35, y, b.cz + 19, 0.3, 2.5, 36, fence);
  add.solid(b.cx + 35, y, b.cz + 19, 0.3, 2.5, 36, fence);
  add.solid(b.cx - 21, y, b.cz + 37, 28, 2.5, 0.3, fence);
  add.solid(b.cx + 21, y, b.cz + 37, 28, 2.5, 0.3, fence);
  for (const s of [-1, 1]) add.solid(b.cx + s * 7.2, CURB_HEIGHT + 2.4, b.cz + 37, 0.5, 4.8, 0.5, '#3a4250');
  // impounded cars in two rows; one bay by the gate is kept free for the next unlucky one
  for (const [z, heading] of [[b.cz + 12, 0], [b.cz + 26, Math.PI]]) {
    for (let x = -27; x <= 27; x += 7) {
      if (Math.abs(x) < 5 || (z === b.cz + 12 && x === 13)) continue;
      add.parking(b.cx + x, z, heading, rng.pick(['sedan', 'hatch', 'van', 'sedan', 'sports']));
    }
  }
  city.signs.push({ x: b.cx, y: CURB_HEIGHT + 4.3, z: b.cz + 37.3, w: 13.6, h: 2.2, face: 0, text: 'DPD IMPOUND', sub: 'Precinct 4 · no refunds, no exceptions', colour: '#6fa8ff', bg: '#0e1626' });
  city.signs.push({ x: b.cx, y: CURB_HEIGHT + 9, z: b.cz - 0.8, w: 18, h: 2.6, face: 0, text: 'DPD PRECINCT 4', sub: 'To serve, protect and upsell', colour: '#ffffff', bg: '#16213e' });
  city.landmarks.precinct = { x: b.cx, z: b.cz + 39, gate: { x: b.cx, z: b.cz + 37 }, bay: { x: b.cx + 13, z: b.cz + 12, heading: 0 }, name: 'DPD Precinct 4' };
}

// SprayDay Auto Paint: the paint shop at the back of an open forecourt that faces the north
// street, low neighbours on either side, and a sign you can read from the next crossing.
function sprayDayBlock(b, rng, add, city, name, colour, palette) {
  b.name = name;
  add.flat(b.cx, b.cz - 18, 30, 38, '#55585f');
  add.building(b.cx, b.cz + 10, 30, 18, 6.5, 'industrial', '#e9e6df', { roof: '#7d8186' });
  add.roofBox(b.cx, CURB_HEIGHT + 2.5, b.cz + 0.9, 11, 4.6, 0.12, '#24272c');
  add.roofBox(b.cx, CURB_HEIGHT + 5.6, b.cz + 0.95, 30, 0.5, 0.14, colour);
  for (const s of [-1, 1]) {
    add.building(b.cx + s * 27, b.cz - 20, 16, 24, rng.range(6, 9), 'lowrise', rng.pick(palette));
    add.building(b.cx + s * 26, b.cz + 22, 18, 26, rng.range(7, 11), 'lowrise', rng.pick(palette));
  }
  city.signs.push({ x: b.cx, y: CURB_HEIGHT + 8.2, z: b.cz + 0.8, w: 17, h: 2.8, face: Math.PI, text: 'SPRAYDAY AUTO PAINT', sub: 'New colour in 9 minutes or it is free*', colour, bg: '#14141c' });
  city.landmarks.sprayShops.push({ name, x: b.cx, z: b.cz - 6 });
}

// The bay shore south of the ring road: Harborside's docks to the west, Sunpier's boardwalk,
// beach and pier to the east.
function buildShore(city, rng, add) {
  const z0 = COAST_Z;
  city.shore = { dockEdge: 548, beachEnd: 572, boardwalk: [z0, z0 + 9], pier: { x: 300, z0: z0 + 9, z1: 700, w: 14 } };
  // container terminal on the apron
  for (let x = -460; x < -60; x += 70) containerRows(add, rng, x + 25, 512, 46, 14, 0);
  city.landmarks.cranes = [-410, -320, -230, -140].map((x) => ({ x, z: 538 }));
  for (const c of city.landmarks.cranes) {
    add.collider(c.x - 12, c.z - 6, c.x - 10, c.z + 6);
    add.collider(c.x + 10, c.z - 6, c.x + 12, c.z + 6);
  }
  city.landmarks.ship = { x: -280, z: 585, length: 190, beam: 30 };
  // palms along the boardwalk and umbrellas on the sand
  for (let x = 14; x < 560; x += 17) add.palm(x + rng.range(-2, 2), z0 + 8 + rng.range(-1, 1), rng.range(1, 1.3), 0.3);
  city.umbrellas = [];
  for (let k = 0; k < 46; k++) {
    const x = rng.range(20, 560);
    if (Math.abs(x - 300) < 14) continue;
    city.umbrellas.push({ x, z: rng.range(z0 + 18, z0 + 50), colour: rng.pick(['#ff5f6d', '#ffd166', '#06d6a0', '#118ab2', '#f78fb3']) });
  }
  city.landmarks.pier = { x: 300, z0: z0 + 9, z1: 700, wheel: { x: 300, z: 664, r: 24 } };
  city.landmarks.lifeguard = { x: 180, z: z0 + 40 };
  // outskirts palms along the outer ring road
  for (let s = -CITY_HALF; s <= CITY_HALF; s += 22) {
    add.palm(s + rng.range(-3, 3), -CITY_HALF - ROAD_HALF - 4, rng.range(0.9, 1.3), 0);
    add.palm(-CITY_HALF - ROAD_HALF - 4, s + rng.range(-3, 3), rng.range(0.9, 1.3), 0);
    add.palm(CITY_HALF + ROAD_HALF + 4, s + rng.range(-3, 3), rng.range(0.9, 1.3), 0);
  }
}

// Billboards stand on lot corners facing the street, each showing one of the city's ads.
function placeBillboards(city, rng) {
  const spots = [[1, 3], [3, 1], [3, 6], [6, 3], [6, 6], [8, 5], [2, 7], [5, 8], [8, 8], [0, 5], [5, 0], [7, 7], [4, 2], [9, 3]];
  spots.forEach(([i, j], n) => {
    const block = city.blocks[j * BLOCKS + i];
    const side = n % 4;
    const face = [0, Math.PI / 2, Math.PI, -Math.PI / 2][side];
    const off = LOT_HALF - 1;
    const dx = [0, 1, 0, -1][side] * off;
    const dz = [1, 0, -1, 0][side] * off;
    const along = rng.range(-12, 12);
    const x = block.cx + dx + (side % 2 === 0 ? along : 0);
    const z = block.cz + dz + (side % 2 === 1 ? along : 0);
    const top = Math.max(14, tallestNear(city, x, z) + 4);
    city.billboards.push({ x, z, y: Math.min(top, 30), face, ad: BILLBOARD_ADS[n % BILLBOARD_ADS.length], w: 14, h: 6 });
  });
  // fixed places, no random numbers drawn: the rest of the plan stays as the seed made it
  for (const b of BOULEVARD_BOARDS) city.billboards.push({ x: b.x, z: COAST_Z + 13, y: 13, face: Math.PI - b.turn * 0.45, ad: b.ad, w: 14, h: 6 });
}

function tallestNear(city, x, z) {
  let h = 0;
  for (const b of city.boxes) if (Math.abs(b.x - x) < b.w / 2 + 2 && Math.abs(b.z - z) < b.d / 2 + 2) h = Math.max(h, b.y + b.h);
  return h;
}

// Invisible walls: the hills to the north, east and west, and the open bay to the south.
function addCityBounds(city) {
  const E = CITY_HALF + 32;
  city.colliders.push({ minX: -E - 40, minZ: -E - 40, maxX: E + 40, maxZ: -E });
  city.colliders.push({ minX: -E - 40, minZ: -E, maxX: -E, maxZ: 700 });
  city.colliders.push({ minX: E, minZ: -E, maxX: E + 40, maxZ: 700 });
  city.colliders.push({ minX: -E, minZ: 549, maxX: 0, maxZ: 700 });
  city.colliders.push({ minX: 0, minZ: 576, maxX: 293, maxZ: 700 });
  // east of the pier the bay is a wall too, except for GOLDEN PARACHUTE's open deck: its
  // four sides are the rails Andrei can walk up to (and step down into a boat from)
  const d = YACHT_DECK;
  city.colliders.push({ minX: 307, minZ: 576, maxX: E, maxZ: d.z0 });
  city.colliders.push({ minX: 307, minZ: d.z1, maxX: E, maxZ: 700 });
  city.colliders.push({ minX: 307, minZ: d.z0, maxX: d.x0, maxZ: d.z1 });
  city.colliders.push({ minX: d.x1, minZ: d.z0, maxX: E, maxZ: d.z1 });
  city.colliders.push({ minX: 293, minZ: 702, maxX: 307, maxZ: 720 });
}

export { DISTRICTS, roadCoord };
