// Turns the city plan's building boxes into one merged mesh per facade style (Old Ditbury stucco,
// Downtown glass, Harborside sheet metal, Sunpier hotels, Palm Heights villas), plus roofs,
// rooftop clutter and Sunpier's neon trim. Windows glow at night through an emissive map.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { FACADES, facadeTextures } from '../render/canvas-textures.js';

const STYLE_LOOK = {
  lowrise: { roughness: 0.9, metalness: 0 },
  towers: { roughness: 0.2, metalness: 0.5 },
  industrial: { roughness: 0.6, metalness: 0.25 },
  neon: { roughness: 0.7, metalness: 0.05 },
  villas: { roughness: 0.85, metalness: 0 },
};
// how hard the lit windows burn at night: office towers' big panes glow softly, so the bloom
// does not turn Downtown into a wall of white squares; homes and hotels glow warm and bright
const WINDOW_GLOW = { lowrise: 1.1, towers: 0.55, industrial: 0.8, neon: 1.05, villas: 1.1 };
// and in what colour: lamplight at home, cold LED panels in the offices
const WINDOW_LIGHT = { lowrise: '#ffd394', towers: '#b9d2ff', industrial: '#ffe2b4', neon: '#ffe0c4', villas: '#ffd394' };

export function buildBuildingMeshes(city) {
  const group = new THREE.Group();
  const builders = {};
  const roofs = new GeometryBuilder();
  for (const style of Object.keys(FACADES)) builders[style] = new GeometryBuilder();

  for (const b of city.boxes) {
    const f = FACADES[b.style];
    const repW = f.cols * f.cellW;
    const repH = f.rows * f.cellH;
    // floors line up across faces; each building starts its windows at its own offset
    const uvFor = (face, fw, fh) => {
      const u0 = (b.u0 * f.cellW) / repW + (face === 'px' || face === 'nz' ? 0.5 : 0);
      const u1 = u0 + fw / repW;
      const v1 = fh / repH;
      return [[u0, 0], [u1, 0], [u1, v1], [u0, v1]];
    };
    builders[b.style].box(b.x, b.y + b.h / 2, b.z, b.w, b.h, b.d, b.color, { top: false, uvFor });
    roofs.flat(b.x, b.y + b.h, b.z, b.w, b.d, b.roof);
  }
  for (const r of city.roofBoxes) roofs.box(r.x, r.y, r.z, r.w, r.h, r.d, r.color, { bottom: r.y - r.h / 2 > 1 });

  const materials = {};
  for (const [style, builder] of Object.entries(builders)) {
    if (builder.empty) continue;
    const tex = facadeTextures(style, city.seed);
    const mat = new THREE.MeshStandardMaterial({
      map: tex.map, emissiveMap: tex.emissive, emissive: new THREE.Color(WINDOW_LIGHT[style]), emissiveIntensity: 0,
      vertexColors: true, envMapIntensity: style === 'towers' ? 1.1 : 0.35, ...STYLE_LOOK[style],
    });
    materials[style] = mat;
    const mesh = new THREE.Mesh(builder.build(), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = `facades-${style}`;
    group.add(mesh);
  }
  const roofMesh = new THREE.Mesh(roofs.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.3 }));
  roofMesh.castShadow = roofMesh.receiveShadow = true;
  group.add(roofMesh);

  const neon = new GeometryBuilder();
  for (const n of city.neon) neon.box(n.x, n.y, n.z, n.w, n.h, n.d, n.color, { bottom: true });
  const neonMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const neonMesh = new THREE.Mesh(neon.build(), neonMat);
  neonMesh.name = 'neon-trim';
  group.add(neonMesh);

  return {
    group,
    // 0 by day, about 1 at night: lit windows and the neon trim's brightness
    setNightGlow(glow) {
      for (const [style, m] of Object.entries(materials)) m.emissiveIntensity = glow * WINDOW_GLOW[style];
      neonMat.color.setScalar(0.55 + glow * 1.6);
    },
  };
}
