// The height of the ground under any point: street level roads, curb-high blocks, the Sunpier
// boardwalk, the beach sloping into the bay and the pier deck. People and cars stand on this.
import { blockAt, CURB_HEIGHT, COAST_Z } from './road-network.js';

export const SEA_LEVEL = -0.6;
export const BOARDWALK = { z0: COAST_Z, z1: COAST_Z + 9, y: 0.3 };
export const BEACH = { z0: COAST_Z + 9, z1: 592, y0: 0.25, y1: -1.45 };
export const PIER = { x0: 293, x1: 307, z0: COAST_Z + 9, z1: 702, y: 1.1 };
export const DOCK = { x1: 0, z1: 548 };
export const EAST_SHORE = 620;

export function groundHeight(x, z) {
  if (z < COAST_Z) return blockAt(x, z) ? CURB_HEIGHT : 0;
  if (x < DOCK.x1) return 0;
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0) return Math.min(PIER.y, BOARDWALK.y + (z - PIER.z0) * 0.12);
  if (z < BOARDWALK.z1) return BOARDWALK.y;
  const t = Math.min(1, (z - BEACH.z0) / (BEACH.z1 - BEACH.z0));
  return BEACH.y0 + (BEACH.y1 - BEACH.y0) * t;
}

export const inWater = (x, z) => groundHeight(x, z) < SEA_LEVEL - 0.3;
