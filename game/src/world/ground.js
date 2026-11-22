// The height of the ground under any point: street level roads, curb-high blocks, the Sunpier
// boardwalk, the beach sloping into the bay, the pier deck, and the open aft deck of Preston's
// yacht out in the marina. People and cars stand on this.
import { blockAt, CURB_HEIGHT, COAST_Z } from './road-network.js';

export const SEA_LEVEL = -0.6;
export const BOARDWALK = { z0: COAST_Z, z1: COAST_Z + 9, y: 0.3 };
export const BEACH = { z0: COAST_Z + 9, z1: 592, y0: 0.25, y1: -1.45 };
export const PIER = { x0: 293, x1: 307, z0: COAST_Z + 9, z1: 702, y: 1.1 };
export const DOCK = { x1: 0, z1: 548 };
export const EAST_SHORE = 620;
// GOLDEN PARACHUTE's party deck: the open stern of her hull (marina-plan.js YACHT is 52 m long
// at x 470, z 676), between the transom and the superstructure, on the hull top.
export const YACHT_DECK = { x0: 444.4, x1: 458, z0: 671, z1: 681, y: SEA_LEVEL + 3 };

export const onYachtDeck = (x, z) => x > YACHT_DECK.x0 && x < YACHT_DECK.x1 && z > YACHT_DECK.z0 && z < YACHT_DECK.z1;

export function groundHeight(x, z) {
  if (z < COAST_Z) return blockAt(x, z) ? CURB_HEIGHT : 0;
  if (onYachtDeck(x, z)) return YACHT_DECK.y;
  if (x < DOCK.x1) return 0;
  if (x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1) return Math.min(PIER.y, BOARDWALK.y + (z - PIER.z0) * 0.12);
  if (z < BOARDWALK.z1) return BOARDWALK.y;
  const t = Math.min(1, (z - BEACH.z0) / (BEACH.z1 - BEACH.z0));
  return BEACH.y0 + (BEACH.y1 - BEACH.y0) * t;
}

export const inWater = (x, z) => groundHeight(x, z) < SEA_LEVEL - 0.3;

// Deep enough for a boat: the bay off the beach and the quay, and all the open sea east of the
// sea wall. (The pier's deck reads as ground here, so its pilings stop boats.)
export const BAY_LIMIT = 1500;
export function deepWater(x, z) {
  if (Math.abs(x) > BAY_LIMIT || z > BAY_LIMIT) return false;
  if (x > EAST_SHORE + 2) return z > -BAY_LIMIT;
  if (x < DOCK.x1) return z > DOCK.z1 + 0.5; // off the quay wall it is deep at once
  return z > COAST_Z && groundHeight(x, z) < SEA_LEVEL - 0.25;
}
