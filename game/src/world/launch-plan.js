// The DitburyOS launch on Sunpier Beach, as plain data (no three.js, no random numbers): a stage
// on the sand facing the boulevard, its LED wall with the sea behind it, crowd barriers, the
// audience's spots, MADDOX SECURE's guard posts and black cars, and Preston Maddox's tender
// waiting in the shallows for his exit. The city plan adds its colliders; world/launch-stage.js
// draws it; missions/live-fire.js fills it with people.

// All in world metres; +z runs from the boulevard (the crowd) out past the stage to the sea.
export const LAUNCH = {
  x: 412, z: 530,                  // centre of the stage deck
  deck: { w: 24, d: 10, top: 1.25 },
  screen: { w: 20, h: 8.5, z: 535.6 },
  podium: { x: 412, z: 528.4 },
  front: { x: 412, z: 517 },       // the front of the crowd, where Andrei can ask his question
  barrierZ: 521.6,
  barrierTop: 0.85,                // waist high: no cover from bullets, a fence for feet
};

// Preston's way off the stage: down the back steps, across the sand, into the water to his tender.
export const MADDOX_EXIT = [{ x: 420, z: 537.5 }, { x: 426, z: 549 }, { x: 430, z: 561.5 }];
export const TENDER = { x: 430, z: 568, heading: 0 };
// The tender's run out to GOLDEN PARACHUTE: west round the marina, then along the yacht's south side.
export const TENDER_ROUTE = [{ x: 380, z: 596 }, { x: 368, z: 660 }, { x: 420, z: 692 }, { x: 466, z: 692 }];

// Where MADDOX SECURE stands before anything happens: the stage corners, its sides, their cars.
export const GUARD_POSTS = [
  { x: 398.5, z: 523.2, side: 1 }, { x: 425.5, z: 523.2, side: -1 },
  { x: 393.5, z: 531, side: 1 }, { x: 430.5, z: 531, side: -1 },
  { x: 387, z: 511.5, side: 1 }, { x: 437, z: 511.5, side: -1 },
];
// Where the escorts come back to once Preston is in his boat: round each side of the deck.
export const GUARD_RALLY = [{ x: 395, z: 527 }, { x: 429, z: 527 }];
export const SECURITY_CARS = [
  { x: 383, z: 517, heading: 0.35 }, { x: 441, z: 517, heading: -0.35 }, { x: 396, z: 542, heading: Math.PI / 2 },
];

// The audience: rows on the sand between the boulevard and the barriers, facing the stage.
export function audienceSpots() {
  const spots = [];
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 6; k++) {
      const x = LAUNCH.x - 12.5 + k * 5 + (row % 2) * 2.4;
      const z = LAUNCH.barrierZ - 2.2 - row * 3.1;
      spots.push({ x, z, heading: Math.atan2(LAUNCH.x - x, LAUNCH.z - z) });
    }
  }
  return spots;
}

// Colliders for the city plan: the deck (bullets do not go through it), the LED wall and the
// barriers (low enough to shoot over).
export function launchColliders() {
  const { x, z, deck, screen, barrierZ, barrierTop } = LAUNCH;
  const list = [
    { minX: x - deck.w / 2, minZ: z - deck.d / 2, maxX: x + deck.w / 2, maxZ: z + deck.d / 2, top: deck.top },
    { minX: x - screen.w / 2, minZ: screen.z - 0.4, maxX: x + screen.w / 2, maxZ: screen.z + 0.4, top: deck.top + screen.h + 1 },
  ];
  for (const [x0, x1] of [[x - 14, x - 2], [x + 2, x + 14]]) list.push({ minX: x0, minZ: barrierZ - 0.3, maxX: x1, maxZ: barrierZ + 0.3, top: barrierTop });
  return list;
}
