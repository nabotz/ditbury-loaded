// Roads, crossings, sidewalks and the ground of every block, plus the land around the city, the
// Harborside dock apron, the Sunpier boardwalk and beach: all merged into a handful of meshes.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import {
  roadTexture, asphaltTexture, crosswalkTexture, pavementTexture, groundNoiseTexture, sandTexture, planksTexture,
} from '../render/canvas-textures.js';
import { BLOCKS, ROAD_HALF, BLOCK_HALF, LOT_HALF, CURB_HEIGHT, COAST_Z, roadCoord, exitsFrom } from './road-network.js';
import { BOARDWALK, BEACH, DOCK, EAST_SHORE } from './ground.js';

const POOL_COLOURS = new Set(['#36c3d6', '#3fc9e0', '#4fb9d8']);

// Depth offsets for layers that lie a few centimetres over each other, seen from far off on the
// title fly-over: the land under the city is pushed back, roads and kerbs stay put, and each layer
// laid on top (lot ground, lawns and yards, zebras, pools) is pulled forward one rung more. Units
// as well as factor, because a slope-only offset does nothing for a face seen straight on.
const DEPTH_LADDER = {
  under: { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 },
  lots: { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 },
  patches: { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 },
  zebra: { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 },
  pools: { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 },
};

export function buildStreetMeshes(city) {
  const group = new THREE.Group();
  const road = new GeometryBuilder();
  const crossings = new GeometryBuilder();
  const zebra = new GeometryBuilder();
  const walks = new GeometryBuilder();
  const lots = new GeometryBuilder();
  const patches = new GeometryBuilder(); // lawns, yards, car parks laid 1 cm over a lot
  const pools = new GeometryBuilder();

  // straight road between two crossings: u across the 14 m, v along in 12 m repeats
  for (let line = 0; line <= BLOCKS; line++) {
    const c = roadCoord(line);
    for (let k = 0; k < BLOCKS; k++) {
      const a = roadCoord(k) + ROAD_HALF;
      const b = roadCoord(k + 1) - ROAD_HALF;
      const len = (b - a) / 12;
      road.quad([a, 0, c + ROAD_HALF], [b, 0, c + ROAD_HALF], [b, 0, c - ROAD_HALF], [a, 0, c - ROAD_HALF], [0, 1, 0],
        [[1, 0], [1, len], [0, len], [0, 0]], '#ffffff');
      road.quad([c - ROAD_HALF, 0, b], [c + ROAD_HALF, 0, b], [c + ROAD_HALF, 0, a], [c - ROAD_HALF, 0, a], [0, 1, 0],
        [[0, len], [1, len], [1, 0], [0, 0]], '#ffffff');
    }
  }
  // crossings, with a zebra and stop line on every arm
  for (let m = 0; m <= BLOCKS; m++) {
    for (let k = 0; k <= BLOCKS; k++) {
      const x = roadCoord(k);
      const z = roadCoord(m);
      crossings.flat(x, 0, z, ROAD_HALF * 2, ROAD_HALF * 2, '#ffffff', 14);
      for (const d of exitsFrom(k, m)) {
        const s = { x: d.z, z: -d.x }; // the incoming lanes' side of this arm
        const near = ROAD_HALF + 0.3;
        const far = near + 4;
        const p = (along, across) => [x + d.x * along + s.x * across, 0.012, z + d.z * along + s.z * across];
        zebra.quad(p(near, -ROAD_HALF), p(near, ROAD_HALF), p(far, ROAD_HALF), p(far, -ROAD_HALF), [0, 1, 0],
          [[0, 1], [1, 1], [1, 0], [0, 0]], '#ffffff');
      }
    }
  }
  fixWinding(zebra);
  // sidewalk ring and lot ground for every block
  for (const b of city.blocks) {
    const ring = [
      [b.cx, b.cz - BLOCK_HALF + 2, BLOCK_HALF * 2, 4], [b.cx, b.cz + BLOCK_HALF - 2, BLOCK_HALF * 2, 4],
      [b.cx - BLOCK_HALF + 2, b.cz, 4, LOT_HALF * 2], [b.cx + BLOCK_HALF - 2, b.cz, 4, LOT_HALF * 2],
    ];
    const tile = (face, fw, fh) => [[0, 0], [fw / 4, 0], [fw / 4, fh / 4], [0, fh / 4]];
    for (const [x, z, w, d] of ring) walks.box(x, CURB_HEIGHT / 2, z, w, CURB_HEIGHT, d, '#ffffff', { uvFor: tile });
    lots.flat(b.cx, CURB_HEIGHT, b.cz, LOT_HALF * 2, LOT_HALF * 2, b.ground, 8);
  }
  for (const f of city.flats) (POOL_COLOURS.has(f.color) ? pools : patches).flat(f.x, f.y, f.z, f.w, f.d, f.color, 8);

  const mk = (builder, material, { shadow = true, name } = {}) => {
    const mesh = new THREE.Mesh(builder.build(), material);
    mesh.receiveShadow = shadow;
    mesh.name = name ?? '';
    group.add(mesh);
    return mesh;
  };
  mk(road, new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.92 }), { name: 'roads' });
  mk(crossings, new THREE.MeshStandardMaterial({ map: asphaltTexture(), roughness: 0.92 }), { name: 'crossings' });
  const zebraMesh = mk(zebra, new THREE.MeshStandardMaterial({ map: crosswalkTexture(), transparent: true, roughness: 0.8, ...DEPTH_LADDER.zebra }), { name: 'crosswalks' });
  zebraMesh.renderOrder = 1;
  mk(walks, new THREE.MeshStandardMaterial({ map: pavementTexture(), roughness: 0.85 }), { name: 'sidewalks' }).castShadow = false;
  const noise = groundNoiseTexture();
  mk(lots, new THREE.MeshStandardMaterial({ map: noise, vertexColors: true, roughness: 0.95, ...DEPTH_LADDER.lots }), { name: 'lots' });
  if (!patches.empty) mk(patches, new THREE.MeshStandardMaterial({ map: noise, vertexColors: true, roughness: 0.95, ...DEPTH_LADDER.patches }), { name: 'lot-patches' });
  mk(pools, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.2, ...DEPTH_LADDER.pools }), { name: 'pools' });

  // the land around the city, the dock apron, the boardwalk and the beach
  const land = new GeometryBuilder();
  // the land ends in a sea wall at EAST_SHORE, so the bay wraps the city's south and east
  land.box((EAST_SHORE - 1700) / 2, -2.06, (COAST_Z - 1700) / 2, EAST_SHORE + 1700, 4, COAST_Z + 1700, '#9fb768', {
    uvFor: (face, fw, fh) => [[0, 0], [fw / 10, 0], [fw / 10, fh / 10], [0, fh / 10]],
  });
  // its top lies 6 cm under every road of the city: pushed back so it never shows through them
  mk(land, new THREE.MeshStandardMaterial({ map: groundNoiseTexture(4), vertexColors: true, roughness: 1, ...DEPTH_LADDER.under }), { name: 'outskirts' });
  const dock = new GeometryBuilder();
  dock.box((DOCK.x1 - 1700) / 2, -2, (COAST_Z + DOCK.z1) / 2, 1700, 4, DOCK.z1 - COAST_Z, '#b3ada2', {
    uvFor: (face, fw, fh) => [[0, 0], [fw / 8, 0], [fw / 8, fh / 8], [0, fh / 8]],
  });
  mk(dock, new THREE.MeshStandardMaterial({ map: groundNoiseTexture(6), vertexColors: true, roughness: 0.9 }), { name: 'dock-apron' });
  const boards = new GeometryBuilder();
  boards.box(EAST_SHORE / 2, BOARDWALK.y / 2 - 0.2, (BOARDWALK.z0 + BOARDWALK.z1) / 2, EAST_SHORE, BOARDWALK.y + 0.4, BOARDWALK.z1 - BOARDWALK.z0, '#ffffff', {
    uvFor: (face, fw, fh) => [[0, 0], [fw / 3, 0], [fw / 3, fh / 3], [0, fh / 3]],
  });
  mk(boards, new THREE.MeshStandardMaterial({ map: planksTexture(), roughness: 0.8 }), { name: 'boardwalk' });
  const sand = new GeometryBuilder();
  const [x0, x1] = [0, EAST_SHORE];
  sand.quad([x0, BEACH.y1, BEACH.z1], [x1, BEACH.y1, BEACH.z1], [x1, BEACH.y0, BEACH.z0], [x0, BEACH.y0, BEACH.z0],
    [0, 0.999, 0.04], [[0, 0], [x1 / 8, 0], [x1 / 8, (BEACH.z1 - BEACH.z0) / 8], [0, (BEACH.z1 - BEACH.z0) / 8]], '#ffffff');
  mk(sand, new THREE.MeshStandardMaterial({ map: sandTexture(), roughness: 1 }), { name: 'beach' });
  return group;
}

// The zebra quads are built from each arm's own frame; flip any that ended up facing down.
function fixWinding(builder) {
  const p = builder.pos;
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i + 3] - p[i]; const az = p[i + 5] - p[i + 2];
    const bx = p[i + 6] - p[i]; const bz = p[i + 8] - p[i + 2];
    if (az * bx - ax * bz < 0) {
      for (const arr of [builder.pos, builder.nor]) for (let c = 0; c < 3; c++) [arr[i + 3 + c], arr[i + 6 + c]] = [arr[i + 6 + c], arr[i + 3 + c]];
      const u = (i / 9) * 6;
      for (let c = 0; c < 2; c++) [builder.uv[u + 2 + c], builder.uv[u + 4 + c]] = [builder.uv[u + 4 + c], builder.uv[u + 2 + c]];
      const col = i;
      for (let c = 0; c < 3; c++) [builder.col[col + 3 + c], builder.col[col + 6 + c]] = [builder.col[col + 6 + c], builder.col[col + 3 + c]];
    }
  }
}
