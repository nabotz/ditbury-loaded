// DPD Air One in the scene: a police helicopter in the DPD's colours (white over navy with a gold
// pinstripe) with its name down the side, a smooth fuselage lofted from cross-sections that
// tapers into the tail boom, a bubble canopy, an engine cowling, a swept fin and tailplane, skids
// on struts, a spinning main rotor (with a faint disc of blur) and tail rotor, flashing red and
// blue lights, and under the nose a searchlight that throws a real spot of light and a soft beam
// of haze onto Andrei while it has him.
import * as THREE from 'three';
import { GeometryBuilder } from './geometry-builder.js';
import { canvasTexture } from './canvas-textures.js';
import { glowMaterial } from './light-pools.js';
import { tube, ellipsoid } from './shapes.js';

const RED = new THREE.Color('#ff1a1a');
const BLUE = new THREE.Color('#1a4dff');
const NAVY = '#16213e';
const WHITE = '#eef1f5';
const GOLD = '#e8c34a';

// The fuselage's cross-sections from nose to tail: [forward, half width, half height, centre height].
const STATIONS = [
  [3.45, 0.16, 0.2, -0.3], [3.2, 0.55, 0.6, -0.15], [2.7, 0.88, 0.9, 0], [1.9, 1.04, 1.02, 0.08], [1.3, 1.07, 1.04, 0.1],
  [0.8, 1.08, 1.05, 0.12], [-0.6, 1.05, 1.0, 0.15], [-1.5, 0.85, 0.82, 0.25], [-2.2, 0.5, 0.52, 0.42],
  [-2.8, 0.3, 0.33, 0.5], [-6.1, 0.18, 0.2, 0.6], [-6.4, 0.05, 0.07, 0.6],
];
// tube() runs along y with angle 0 facing +z: turned so it runs nose to tail with angle 0 on top
const LENGTHWISE = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const rings = (from, to) => STATIONS.filter(([f]) => f <= from && f >= to).map(([f, rx, rz, z]) => ({ y: -f, rx, rz, z }));

function rod(b, a, c, r, colour) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...c);
  const len = from.distanceTo(to);
  const m = new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()), new THREE.Vector3(1, 1, 1));
  b.addGeometry(new THREE.CylinderGeometry(r, r, len, 8), m, colour);
}

function airframe() {
  const b = new GeometryBuilder();
  const side = 1.85;
  // white over navy with a gold pinstripe between them; the canopy takes the top of the nose
  b.addGeometry(tube(rings(1.3, -7), 22, { arc: [-side, side] }), LENGTHWISE, WHITE);
  for (const s of [-1, 1]) b.addGeometry(tube(rings(4, -7), 2, { arc: s > 0 ? [side, side + 0.1] : [-side - 0.1, -side] }), LENGTHWISE, GOLD);
  b.addGeometry(tube(rings(4, -7), 18, { arc: [side + 0.1, Math.PI * 2 - side - 0.1] }), LENGTHWISE, NAVY);
  // the engine cowling and its exhausts, the mast and the rotor head
  b.addGeometry(ellipsoid(0.62, 0.36, 1.35, 12, 8), new THREE.Matrix4().makeTranslation(0, 1.12, -0.2), '#d3d8df');
  for (const s of [-1, 1]) b.addGeometry(new THREE.CylinderGeometry(0.13, 0.15, 0.4, 10).rotateX(Math.PI / 2 - 0.3), new THREE.Matrix4().makeTranslation(s * 0.34, 1.12, -1.4), '#2a2d33');
  b.addGeometry(new THREE.CylinderGeometry(0.13, 0.16, 0.45, 10), new THREE.Matrix4().makeTranslation(0, 1.55, 0.1), '#3a4252');
  b.addGeometry(new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12), new THREE.Matrix4().makeTranslation(0, 1.75, 0.1), '#2a2d33');
  // a swept fin, a small ventral fin and the tailplane with its end plates
  const fin = new THREE.Shape([[-6.0, 0.55], [-6.55, 2.15], [-6.05, 2.15], [-5.45, 0.62]].map(([f, u]) => new THREE.Vector2(f, u)));
  const finGeo = new THREE.ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }).translate(0, 0, -0.06).rotateY(-Math.PI / 2);
  b.addGeometry(finGeo, new THREE.Matrix4(), NAVY);
  b.box(0, 0.25, -6.0, 0.08, 0.5, 0.5, NAVY);
  b.box(0, 0.62, -5.55, 2.1, 0.07, 0.55, WHITE);
  for (const s of [-1, 1]) b.box(s * 1.05, 0.62, -5.55, 0.06, 0.4, 0.5, NAVY);
  // skids on struts, their toes turned up
  for (const s of [-1, 1]) {
    rod(b, [s * 1.1, -1.6, -1.6], [s * 1.1, -1.6, 2.1], 0.06, '#20242c');
    rod(b, [s * 1.1, -1.6, 2.1], [s * 1.1, -1.4, 2.5], 0.06, '#20242c');
    for (const z of [-0.7, 1.3]) rod(b, [s * 0.7, -0.85, z], [s * 1.1, -1.6, z], 0.05, '#20242c');
  }
  return b.build();
}

// The bubble over the cockpit: the top of the nose sections, a little proud of the fuselage.
function canopy() {
  const g = new GeometryBuilder();
  const nose = rings(4, 1.3).map((r) => ({ ...r, rx: r.rx + 0.01, rz: r.rz + 0.01 }));
  g.addGeometry(tube(nose, 20, { arc: [-1.85, 1.85] }), LENGTHWISE, '#ffffff');
  return g.build();
}

function nameDecal() {
  return canvasTexture(512, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = NAVY;
    ctx.font = 'bold 64px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DPD  AIR ONE', w / 2, 70, w - 20);
  }, { repeat: false });
}

export function createHelicopterArt(scene) {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  root.visible = false;
  scene.add(root);
  const body = new THREE.Mesh(airframe(), new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.2 }));
  body.castShadow = true;
  root.add(body);
  const glass = new THREE.Mesh(canopy(), new THREE.MeshPhysicalMaterial({ color: '#0e1a26', metalness: 0.2, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.7 }));
  root.add(glass);
  const decalMat = new THREE.MeshBasicMaterial({ map: nameDecal(), transparent: true, depthWrite: false });
  for (const s of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.44), decalMat);
    decal.position.set(s * 1.07, 0.36, -0.1);
    decal.rotation.y = s * Math.PI / 2;
    root.add(decal);
  }
  // rotors: two long blades, and a faint disc where they blur
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.75, 0.1);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#1c1f24', roughness: 0.6 });
  for (const a of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.06, 0.32), bladeMat);
    blade.rotation.y = a;
    rotor.add(blade);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(5.8, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c9d2dc', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  disc.position.y = 1.75;
  disc.position.z = 0.1;
  root.add(rotor, disc);
  const tail = new THREE.Group();
  tail.position.set(0.18, 1.0, -6.0);
  for (const a of [0, Math.PI / 2]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.0, 0.18), bladeMat);
    blade.rotation.x = a;
    tail.add(blade);
  }
  root.add(tail);
  // lights: red and blue strobes on the tail and belly, flashing in turn
  const red = new THREE.MeshBasicMaterial({ color: '#ff1a1a', toneMapped: false });
  const blue = new THREE.MeshBasicMaterial({ color: '#1a4dff', toneMapped: false });
  const lamp = (mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.22), mat);
    m.position.set(x, y, z);
    root.add(m);
  };
  lamp(red, 0, 2.2, -6.3); lamp(blue, 0, -1.0, 1.2); lamp(red, -0.78, 0.92, 0.4); lamp(blue, 0.78, 0.92, 0.4);
  // the searchlight: a real spot, its lamp, and a beam of haze down to Andrei
  const spot = new THREE.SpotLight('#f4f8ff', 0, 140, 0.16, 0.45, 2);
  spot.position.set(0, -1.1, 2.7);
  root.add(spot, spot.target);
  const lampHead = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  lampHead.position.set(0, -1.15, 2.7);
  root.add(lampHead);
  const beamMat = glowMaterial('cone', '#e8f2ff');
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0), beamMat);
  beam.renderOrder = 3;
  beam.visible = false;
  scene.add(beam);

  const tmp = new THREE.Vector3();
  const world = new THREE.Vector3();
  const DOWN = new THREE.Vector3(0, -1, 0);
  return {
    // h: Air One's state, or nothing when it is not up; focus: Andrei; glow: the night glow
    sync(h, time, focus, glow = 0) {
      root.visible = !!h;
      beam.visible = false;
      spot.intensity = 0;
      if (!h) return;
      root.position.set(h.x, h.y, h.z);
      root.rotation.set(h.tilt, h.heading, -h.bank);
      rotor.rotation.y = h.rotor;
      tail.rotation.x = h.rotor * 1.7;
      const flash = Math.floor(time * 4) % 2 === 0;
      red.color.copy(RED).multiplyScalar(flash ? 2.2 : 0.15);
      blue.color.copy(BLUE).multiplyScalar(flash ? 0.15 : 2.2);
      if (!h.sees) return;
      // the light on Andrei
      root.updateMatrixWorld(true);
      root.worldToLocal(tmp.set(focus.x, focus.y, focus.z));
      spot.target.position.copy(tmp);
      spot.intensity = 1500;
      lampHead.getWorldPosition(world);
      tmp.set(focus.x - world.x, focus.y - world.y, focus.z - world.z);
      const len = tmp.length();
      beam.visible = true;
      beam.position.copy(world);
      beam.scale.set(3.2, len, 3.2);
      beam.quaternion.setFromUnitVectors(DOWN, tmp.normalize());
      beamMat.uniforms.uStrength.value = 0.55 - glow * 0.3;
    },
  };
}
