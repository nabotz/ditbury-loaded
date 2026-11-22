// The bay that wraps Ditbury's south and east shores, the hills that frame it from the land side,
// and the beach life between: the sea (render/sea-material.js), green hills, umbrellas and a
// lifeguard hut.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { createSeaMaterial } from '../render/sea-material.js';
import { createRng } from '../core/seeded-rng.js';
import { SEA_LEVEL } from './ground.js';
import { CITY_HALF } from './road-network.js';

export function buildBayAndHills(city) {
  const group = new THREE.Group();
  const water = createSeaMaterial();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), water.material);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = SEA_LEVEL;
  sea.name = 'bay';
  group.add(sea);

  // hills: squashed, jittered spheres in a horseshoe around the land side of the city
  const rng = createRng(city.seed + 99);
  const hills = new GeometryBuilder();
  for (let k = 0; k < 26; k++) {
    const a = Math.PI * (0.95 + (k / 25) * 0.8) + rng.range(-0.05, 0.05);
    const r = rng.range(820, 1250);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r * 0.9 - 80;
    if (z > 380 || x > 520) continue;
    const size = rng.range(160, 320);
    const geo = new THREE.IcosahedronGeometry(1, 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const j = 1 + (Math.sin(p.getX(i) * 7 + k) * Math.cos(p.getZ(i) * 5 - k)) * 0.12;
      p.setXYZ(i, p.getX(i) * j, Math.max(-0.2, p.getY(i)) * j, p.getZ(i) * j);
    }
    geo.computeVertexNormals();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, -size * 0.08, z), new THREE.Quaternion(), new THREE.Vector3(size, size * rng.range(0.32, 0.55), size));
    hills.addGeometry(geo, m, rng.pick(['#6f9a4f', '#7aa257', '#88a85c', '#5f8a48']));
  }
  const hillMesh = new THREE.Mesh(hills.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  hillMesh.name = 'hills';
  group.add(hillMesh);

  // beach umbrellas and a lifeguard hut
  const beach = new GeometryBuilder();
  const cone = new THREE.ConeGeometry(1.7, 0.7, 8, 1, true);
  const pole = new THREE.CylinderGeometry(0.04, 0.04, 2.4, 4);
  const launch = city.landmarks.launch;
  for (const u of city.umbrellas) {
    if (Math.abs(u.x - launch.x) < 34 && u.z < launch.z + 16) continue; // cleared for the launch stage and its crowd
    const y = 0.25 - (u.z - (CITY_HALF + 16)) * 0.02;
    beach.addGeometry(pole, new THREE.Matrix4().makeTranslation(u.x, y + 1.2, u.z), '#eeeeee');
    beach.addGeometry(cone, new THREE.Matrix4().makeTranslation(u.x, y + 2.5, u.z), u.colour);
    beach.box(u.x + 1.3, y + 0.2, u.z + 0.6, 0.7, 0.2, 1.9, '#ffffff');
  }
  const lg = city.landmarks.lifeguard;
  for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) beach.box(lg.x + dx, 1.4, lg.z + dz, 0.2, 3.4, 0.2, '#f2f2f2');
  beach.box(lg.x, 3.6, lg.z, 3.4, 2.2, 3.4, '#ff5b4a');
  beach.box(lg.x, 4.9, lg.z, 4, 0.3, 4, '#ffffff');
  const beachMesh = new THREE.Mesh(beach.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }));
  beachMesh.castShadow = true;
  group.add(beachMesh);

  return {
    group,
    // the waves move with the clock; the water takes its light from the sky for the hour
    update(t, sky) {
      water.update(t, sky);
    },
  };
}
