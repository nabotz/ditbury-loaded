// DPD Air One in the scene: a navy police helicopter with a white stripe and its name down the
// side, a glass nose, skids, a spinning main rotor (with a faint disc of blur) and tail rotor,
// flashing red and blue lights, and under the nose a searchlight that throws a real spot of
// light and a soft beam of haze onto Andrei while it has him.
import * as THREE from 'three';
import { GeometryBuilder } from './geometry-builder.js';
import { canvasTexture } from './canvas-textures.js';
import { glowMaterial } from './light-pools.js';

const RED = new THREE.Color('#ff1a1a');
const BLUE = new THREE.Color('#1a4dff');

function airframe() {
  const b = new GeometryBuilder();
  const navy = '#16213e';
  b.box(0, 0, 0.3, 2.1, 1.9, 4.6, navy);            // cabin
  b.box(0, -0.15, 2.55, 1.7, 1.3, 1.2, navy);       // nose
  b.box(0, 0.25, -3.6, 0.55, 0.6, 5.2, navy);       // tail boom
  b.box(0, 1.05, -6.0, 0.18, 1.7, 1.1, navy);       // fin
  b.box(0, 0.45, -5.7, 2.0, 0.12, 0.7, navy);       // tailplane
  b.box(0, -0.2, 0.3, 2.14, 0.32, 4.64, '#f2f4f7'); // white stripe
  b.box(0, 1.05, 0.1, 1.1, 0.4, 1.6, '#2b3446');    // engine hump
  b.box(0, 1.45, 0.1, 0.25, 0.5, 0.25, '#3a4252');  // mast
  for (const s of [-1, 1]) {
    b.box(s * 1.05, -1.6, 0.4, 0.14, 0.12, 4.4, '#20242c');   // skid
    for (const z of [-0.6, 1.4]) b.box(s * 0.9, -1.25, z, 0.1, 0.7, 0.1, '#20242c');
  }
  return b.build();
}

function nameDecal() {
  return canvasTexture(512, 96, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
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
  const body = new THREE.Mesh(airframe(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.35, envMapIntensity: 1.2 }));
  body.castShadow = true;
  root.add(body);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.0, 1.3), new THREE.MeshStandardMaterial({ color: '#0e1a26', metalness: 0.7, roughness: 0.08, envMapIntensity: 1.6 }));
  glass.position.set(0, 0.45, 2.35);
  root.add(glass);
  const decalMat = new THREE.MeshBasicMaterial({ map: nameDecal(), transparent: true, depthWrite: false });
  for (const s of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.64), decalMat);
    decal.position.set(s * 1.07, 0.35, 0.1);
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
  lamp(red, 0, 1.95, -6.4); lamp(blue, 0, -1.0, 1.2); lamp(red, -1.08, 0.9, 0.4); lamp(blue, 1.08, 0.9, 0.4);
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
