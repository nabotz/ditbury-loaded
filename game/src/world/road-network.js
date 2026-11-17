// Ditbury's street grid: one square grid of four-lane roads, right-hand traffic, a traffic light at
// every crossing. Everything that drives (traffic, police, the player's GPS) reads its lanes,
// stop lines and signal phases from here, so the rules of the road live in one place.
import { hash2 } from '../core/seeded-rng.js';

export const BLOCKS = 10;                          // blocks per side
export const PITCH = 96;                           // road centre to road centre, metres
export const ROAD_HALF = 7;                        // two 3.5 m lanes each way
export const SIDEWALK = 4;
export const BLOCK_HALF = PITCH / 2 - ROAD_HALF;   // 41: curb, measured from the block centre
export const LOT_HALF = BLOCK_HALF - SIDEWALK;     // 37: where the buildings start
export const CITY_HALF = (BLOCKS * PITCH) / 2;     // 480: the outer ring road
export const CURB_HEIGHT = 0.18;
export const LANE_OFFSETS = [1.75, 5.25];          // inner and outer lane, right of the centre line
export const STOP_LINE = 9.5;                      // metres before a crossing's centre
export const COAST_Z = CITY_HALF + ROAD_HALF;      // the south ring road meets the bay here

export const DIRS = [
  { x: 1, z: 0, axis: 'x', name: 'east' },
  { x: -1, z: 0, axis: 'x', name: 'west' },
  { x: 0, z: 1, axis: 'z', name: 'south' },
  { x: 0, z: -1, axis: 'z', name: 'north' },
];

export const roadCoord = (k) => -CITY_HALF + k * PITCH;
export const blockCentre = (i) => -CITY_HALF + (i + 0.5) * PITCH;
export const nodeExists = (k, m) => k >= 0 && k <= BLOCKS && m >= 0 && m <= BLOCKS;
export const nodePos = (k, m) => ({ x: roadCoord(k), z: roadCoord(m) });

// Right of a heading (dx, dz) on the ground plane, with x east and z south.
export function laneOffset(dir, lane) {
  const o = LANE_OFFSETS[lane];
  return { x: -dir.z * o, z: dir.x * o };
}

export function exitsFrom(k, m) {
  return DIRS.filter((d) => nodeExists(k + d.x, m + d.z));
}

export function nearestNode(x, z) {
  const clampK = (v) => Math.max(0, Math.min(BLOCKS, Math.round((v + CITY_HALF) / PITCH)));
  return { k: clampK(x), m: clampK(z) };
}

// Which block a point stands in, with its local offset, or null on a road or outside the grid.
export function blockAt(x, z) {
  const i = Math.floor((x + CITY_HALF) / PITCH);
  const j = Math.floor((z + CITY_HALF) / PITCH);
  if (i < 0 || j < 0 || i >= BLOCKS || j >= BLOCKS) return null;
  const lx = x - blockCentre(i);
  const lz = z - blockCentre(j);
  if (Math.abs(lx) > BLOCK_HALF || Math.abs(lz) > BLOCK_HALF) return null;
  return { i, j, lx, lz };
}

export function onRoad(x, z) {
  const near = (v) => {
    const r = ((v + CITY_HALF) % PITCH + PITCH) % PITCH;
    return r < ROAD_HALF || r > PITCH - ROAD_HALF;
  };
  const inside = (v) => v > -CITY_HALF - ROAD_HALF && v < CITY_HALF + ROAD_HALF;
  return inside(x) && inside(z) && (near(x) || near(z));
}

// Signals: each crossing runs a 24 s cycle (east-west green, amber, all red, north-south green,
// amber, all red) shifted by a per-crossing offset, so the city never turns green all at once.
const CYCLE = 24;
export function signalState(k, m, axis, t) {
  const phase = (t + hash2(k, m, 11) * CYCLE) % CYCLE;
  const local = axis === 'x' ? phase : (phase + CYCLE / 2) % CYCLE;
  if (local < 9) return 'green';
  if (local < 11) return 'amber';
  return 'red';
}

// One straight run of a lane: from just past crossing (k, m) to the stop line of the next one.
export function laneRun(k, m, dir, lane) {
  const a = nodePos(k, m);
  const off = laneOffset(dir, lane);
  return {
    from: { x: a.x + dir.x * STOP_LINE + off.x, z: a.z + dir.z * STOP_LINE + off.z },
    to: { x: a.x + dir.x * (PITCH - STOP_LINE) + off.x, z: a.z + dir.z * (PITCH - STOP_LINE) + off.z },
    next: { k: k + dir.x, m: m + dir.z },
  };
}

// The path through a crossing from one lane into another, as a few points on a quadratic curve.
export function turnPath(k, m, inDir, outDir, lane) {
  const c = nodePos(k, m);
  const offIn = laneOffset(inDir, lane);
  const offOut = laneOffset(outDir, lane);
  const p0 = { x: c.x - inDir.x * STOP_LINE + offIn.x, z: c.z - inDir.z * STOP_LINE + offIn.z };
  const p2 = { x: c.x + outDir.x * STOP_LINE + offOut.x, z: c.z + outDir.z * STOP_LINE + offOut.z };
  const straight = inDir.x === outDir.x && inDir.z === outDir.z;
  const p1 = straight ? { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 } : { x: c.x + offIn.x + offOut.x, z: c.z + offIn.z + offOut.z };
  const pts = [];
  for (let s = 1; s <= 4; s++) {
    const t = s / 4;
    const u = 1 - t;
    pts.push({ x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, z: u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z });
  }
  return pts;
}
