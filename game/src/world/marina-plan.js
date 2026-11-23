// Where Ditbury keeps its boats, as plain data (no three.js, no random numbers): speedboat berths
// beside the Sunpier pier and along the Harborside quay, where Andrei can step down into one, and
// Sunpier Marina out on the water east of the pier: floating pontoons, moored yachts, and Preston
// Maddox's superyacht GOLDEN PARACHUTE at the end. Every hull and pontoon is an obstacle to boats.
import { PIER, DOCK } from './ground.js';

export const YACHT = { name: 'GOLDEN PARACHUTE', owner: 'Preston Maddox', x: 470, z: 676, length: 52, beam: 11, heading: Math.PI / 2 };
export const MARINA_WALK = { x0: 378, x1: 566, z: 618, width: 3.2 };
const FINGERS = [392, 416, 440, 464, 488, 512, 536, 560];
const FINGER_LENGTH = 18;

// an axis-aligned footprint centred on (x, z), w across in x and d deep in z: what boats bump into
const box = (x, z, w, d) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

export function planMarina() {
  const berths = [];
  // beside the pier, near its seaward end, bows out to sea: step down from the deck
  for (const z of [596, 618, 640]) berths.push({ x: PIER.x1 + 1.9, z, heading: Math.PI, where: 'pier' });
  // along the quay at Harborside's east end, parallel to the wall
  for (const x of [-26, -44]) berths.push({ x, z: DOCK.z1 + 1.9, heading: Math.PI / 2, where: 'quay' });
  const pontoons = [box((MARINA_WALK.x0 + MARINA_WALK.x1) / 2, MARINA_WALK.z, MARINA_WALK.x1 - MARINA_WALK.x0, MARINA_WALK.width)];
  for (const x of FINGERS) pontoons.push(box(x, MARINA_WALK.z + MARINA_WALK.width / 2 + FINGER_LENGTH / 2, 2, FINGER_LENGTH));
  // the marina's own boats: speedboats and cabin cruisers between the fingers
  const moored = [];
  FINGERS.slice(0, -1).forEach((x, i) => {
    const slip = { x: x + 12, z: MARINA_WALK.z + 11, heading: Math.PI, kind: i % 3 === 1 ? 'cruiser' : 'speedboat' };
    if (slip.kind === 'speedboat') berths.push({ ...slip, where: 'marina' });
    else moored.push(slip);
  });
  const hulls = moored.map((m) => box(m.x, m.z, 3.4, 11));
  const along = Math.abs(Math.sin(YACHT.heading)) > 0.5;
  hulls.push(box(YACHT.x, YACHT.z, along ? YACHT.length : YACHT.beam, along ? YACHT.beam : YACHT.length));
  return { berths, pontoons, moored, yacht: YACHT, obstacles: [...pontoons, ...hulls] };
}

// The Harborside freighter's hull, which boats must also go round.
export function shipObstacle(ship) {
  return box(ship.x, ship.z, ship.length, ship.beam);
}
