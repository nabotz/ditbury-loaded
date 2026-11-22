// Places on Ditbury's streets that the side activities need: a kerb where a Human Taxi fare waits
// (with the lane beside it where the cab pulls in), the middle of a street where a race checkpoint
// hangs, and a random kerb some distance away. Plain numbers from the road grid, no art.
import { BLOCKS, BLOCK_HALF, PITCH, blockCentre, roadCoord, laneOffset, DIRS } from './road-network.js';
import { blockDistrict } from './districts.js';

const SIDES = ['north', 'south', 'west', 'east'];
const KERB_IN = 1.6;   // from the curb into the sidewalk, where a fare stands
const LANE_OUT = 3.5;  // from the curb into the road, the lane a car stops in

// The kerb on one side of block (i, j), `along` metres from the side's middle: where a person
// waits (kerb) and where a car stops beside them (lane), plus the street's direction of travel
// in that lane, so a driver arriving the right way round knows it.
export function kerbSpot(i, j, side, along = 0) {
  const cx = blockCentre(i);
  const cz = blockCentre(j);
  const n = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[side];
  const ax = n[1] !== 0 ? along : 0;
  const az = n[0] !== 0 ? along : 0;
  const kerb = { x: cx + n[0] * (BLOCK_HALF - KERB_IN) + ax, z: cz + n[1] * (BLOCK_HALF - KERB_IN) + az };
  const lane = { x: cx + n[0] * (BLOCK_HALF + LANE_OUT) + ax, z: cz + n[1] * (BLOCK_HALF + LANE_OUT) + az };
  return { kerb, lane, side, block: [i, j], district: blockDistrict(i, j).name, street: streetName(i, j, side) };
}

// A street name for the kerb, so a fare can say where they are going ("Calle Mango, Old Ditbury").
const NAMES_X = ['Calle Mango', 'Avenida Coral', 'Tamarind Row', 'Founders Way', 'Gecko Street', 'Ocean Drive', 'Hibiscus Lane', 'Pelican Avenue', 'Breeze Street', 'Lagoon Road', 'Seawall Road'];
const NAMES_Z = ['Harbour Road', 'Dockside Avenue', 'Cannery Street', 'Market Street', 'Tower Avenue', 'Palm Boulevard', 'Sunset Strip', 'Pier Road', 'Villa Drive', 'Ridge Road', 'Lighthouse Road'];
export function streetName(i, j, side) {
  if (side === 'north') return NAMES_X[j];
  if (side === 'south') return NAMES_X[j + 1];
  if (side === 'west') return NAMES_Z[i];
  return NAMES_Z[i + 1];
}

// A random kerb between `minD` and `maxD` metres (as the crow flies) from `from`.
export function randomKerbSpot(rng, from, minD, maxD) {
  let best = null;
  for (let tries = 0; tries < 40; tries++) {
    const spot = kerbSpot(rng.int(0, BLOCKS - 1), rng.int(0, BLOCKS - 1), rng.pick(SIDES), rng.range(-22, 22));
    const d = Math.hypot(spot.lane.x - from.x, spot.lane.z - from.z);
    if (d >= minD && d <= maxD) return spot;
    best ??= spot;
  }
  return best;
}

// The middle of the street that runs from crossing (k, m) one block along `axis`: x runs east
// from (k, m), z runs south. A race checkpoint spans all four lanes there.
export function midStreet(k, m, axis) {
  return axis === 'x' ? { x: roadCoord(k) + PITCH / 2, z: roadCoord(m) } : { x: roadCoord(k), z: roadCoord(m) + PITCH / 2 };
}

// A grid slot on a street, `back` metres behind `at` in lane `lane` of traffic heading `dir`.
export function gridSlot(at, dirName, lane, back) {
  const dir = DIRS.find((d) => d.name === dirName);
  const off = laneOffset(dir, lane);
  return { x: at.x + off.x - dir.x * back, z: at.z + off.z - dir.z * back, heading: Math.atan2(dir.x, dir.z) };
}
