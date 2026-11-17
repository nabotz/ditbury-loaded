// The five districts of Ditbury, a sunny bay city, each with its own building style, ground and
// colours. A block belongs to the district whose seat is nearest (weighted), with a seeded wobble
// so the borders wander like real neighbourhoods instead of following a ruler.
import { hash2 } from '../core/seeded-rng.js';
import { BLOCKS, CITY_HALF, PITCH, blockCentre } from './road-network.js';

export const DISTRICTS = {
  old: {
    id: 'old', name: 'Old Ditbury', tagline: "Low rents, loud parrots, Andrei's flat",
    style: 'lowrise', seat: [1.6, 2.0], weight: 1.25, mapColor: '#d9b48c', ground: '#cfae86',
  },
  heights: {
    id: 'heights', name: 'Palm Heights', tagline: 'Villas, pools and people who say "ecosystem"',
    style: 'villas', seat: [8.4, 1.2], weight: 0.95, mapColor: '#a4c98c', ground: '#86b25c',
  },
  downtown: {
    id: 'downtown', name: 'Downtown', tagline: 'Glass, money and HYPERFLOP Tower',
    style: 'towers', seat: [5.2, 4.3], weight: 0.85, mapColor: '#a8b8c8', ground: '#a9abad',
  },
  harbor: {
    id: 'harbor', name: 'Harborside', tagline: "Cranes, containers and Charles's tow yard",
    style: 'industrial', seat: [1.3, 8.3], weight: 1.0, mapColor: '#b9ad9c', ground: '#8f8c86',
  },
  sunpier: {
    id: 'sunpier', name: 'Sunpier Beach', tagline: 'Neon hotels, palm trees and $14 coconuts',
    style: 'neon', seat: [7.8, 9.0], weight: 0.85, mapColor: '#f2bccb', ground: '#e4d2aa',
  },
};
export const DISTRICT_LIST = Object.values(DISTRICTS);

export function districtForBlock(i, j) {
  let best = null;
  let bestD = Infinity;
  for (const d of DISTRICT_LIST) {
    const wob = (hash2(i, j, d.id.length * 31) - 0.5) * 1.1;
    const dist = Math.hypot(i + 0.5 - d.seat[0], j + 0.5 - d.seat[1]) / d.weight + wob;
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return best;
}

const blockTable = [];
for (let j = 0; j < BLOCKS; j++) for (let i = 0; i < BLOCKS; i++) blockTable.push(districtForBlock(i, j));

// The district under any point of the map, the bay shore and outskirts included.
export function districtAt(x, z) {
  const i = Math.floor((x + CITY_HALF) / PITCH);
  const j = Math.floor((z + CITY_HALF) / PITCH);
  if (i >= 0 && j >= 0 && i < BLOCKS && j < BLOCKS) return blockTable[j * BLOCKS + i];
  if (z > CITY_HALF - PITCH) return x < 0 ? DISTRICTS.harbor : DISTRICTS.sunpier;
  let best = DISTRICTS.downtown;
  let bestD = Infinity;
  for (const d of DISTRICT_LIST) {
    const dist = Math.hypot(x - blockCentre(d.seat[0] - 0.5), z - blockCentre(d.seat[1] - 0.5));
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return best;
}

export const blockDistrict = (i, j) => blockTable[j * BLOCKS + i];
