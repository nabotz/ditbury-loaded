// The DitburyOS core cage, as plain data (no three.js, no random numbers): a fenced server yard
// against the east face of HYPERFLOP Tower's podium. Rows of server racks (cover, waist to head
// high), a gate in the fence onto the avenue, and at the podium wall the core itself, a glowing
// pylon with a console where the master keycard goes in. KILL SWITCH is played here; the city
// plan adds its colliders and world/ditburyos-core.js draws it.

export function planCore(tower) {
  const x0 = tower.x + 26;   // the podium's east face
  const x1 = tower.x + 36;   // the fence, a metre inside the lot edge
  const z0 = tower.z - 22;
  const z1 = tower.z + 22;
  const racks = [];
  // six racks in two banks, leaving the aisle from the gate to the console clear
  for (const dz of [-18, -13, -8, 8, 13, 18]) racks.push({ x: x0 + 5, z: tower.z + dz, w: 5.5, d: 1, h: 2.2 });
  return {
    cage: { x0, x1, z0, z1, fence: 2.8 },
    gate: { x: x1, z: tower.z, half: 2.6 },
    pylon: { x: x0 + 0.7, z: tower.z },
    console: { x: x0 + 2.2, z: tower.z },
    racks,
    // MADDOX SECURE on the night shift: two at the gate, four among the racks
    posts: [
      { x: x1 + 1.6, z: tower.z - 4, side: 1 }, { x: x1 + 1.6, z: tower.z + 4, side: -1 },
      { x: x0 + 4, z: tower.z - 10.5, side: 1 }, { x: x0 + 4, z: tower.z + 10.5, side: -1 },
      { x: x0 + 8.5, z: tower.z - 15.5, side: 1 }, { x: x0 + 8.5, z: tower.z + 15.5, side: -1 },
    ],
    rally: [{ x: x0 + 3, z: tower.z - 4 }, { x: x0 + 3, z: tower.z + 4 }],
    // a Zipline 600 at the kerb outside the gate: Charles's idea of a getaway
    bike: { x: x1 + 8, z: tower.z + 9, heading: Math.PI },
  };
}

// The fence stops feet but not bullets or eyes (chain link, collider below waist height); the
// racks stop everything.
export function coreColliders(core) {
  const { x0, x1, z0, z1 } = core.cage;
  const low = 0.85;
  const g = core.gate;
  const list = [
    { minX: x1 - 0.15, minZ: z0, maxX: x1 + 0.15, maxZ: g.z - g.half, top: low },
    { minX: x1 - 0.15, minZ: g.z + g.half, maxX: x1 + 0.15, maxZ: z1, top: low },
    { minX: x0, minZ: z0 - 0.15, maxX: x1, maxZ: z0 + 0.15, top: low },
    { minX: x0, minZ: z1 - 0.15, maxX: x1, maxZ: z1 + 0.15, top: low },
    { minX: core.pylon.x - 0.6, minZ: core.pylon.z - 0.6, maxX: core.pylon.x + 0.6, maxZ: core.pylon.z + 0.6, top: 6 },
  ];
  for (const r of core.racks) list.push({ minX: r.x - r.w / 2, minZ: r.z - r.d / 2, maxX: r.x + r.w / 2, maxZ: r.z + r.d / 2, top: r.h });
  return list;
}
