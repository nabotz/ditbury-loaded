// DitburyOS drones in the scene: a dark quadcopter with spinning rotors and police lights, and
// while it has Andrei, a spotlight with a visible cone of light pinned on him. Pooled: a drone
// mesh is borrowed when a drone launches and returned when it lands or leaves.
import * as THREE from 'three';
import { GeometryBuilder } from './geometry-builder.js';
import { glowMaterial } from './light-pools.js';

const POOL = 6;

function droneGeometry() {
  const b = new GeometryBuilder();
  b.box(0, 0, 0, 0.7, 0.22, 0.7, '#22262d');
  b.box(0, 0.13, 0, 0.42, 0.08, 0.42, '#e8eef5');
  b.box(0, -0.16, 0.18, 0.18, 0.12, 0.18, '#111418');
  for (const [x, z] of [[0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]]) {
    b.box(x / 2, 0.02, z / 2, Math.abs(x) * 1.2 + 0.06, 0.06, 0.08, '#30353d');
    b.box(x, 0.06, z, 0.12, 0.14, 0.12, '#30353d');
  }
  return b.build();
}

export function createDroneArt(scene) {
  const bodyGeo = droneGeometry();
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.4 });
  const rotorGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.02, 14);
  const rotorMat = new THREE.MeshBasicMaterial({ color: '#c9d2dc', transparent: true, opacity: 0.35, depthWrite: false });
  const coneGeo = new THREE.ConeGeometry(1, 1, 24, 1, true).translate(0, -0.5, 0);
  // the beam: soft-edged additive haze, brightest at the drone, so three of them stacked over
  // Andrei at night light him up without whiting out the screen
  const beamMat = glowMaterial('cone', '#dff2ff');
  beamMat.uniforms.uStrength.value = 0.2;
  const pool = [];
  for (let i = 0; i < POOL; i++) {
    const group = new THREE.Group();
    group.add(new THREE.Mesh(bodyGeo, bodyMat));
    const rotors = [];
    for (const [x, z] of [[0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]]) {
      const r = new THREE.Mesh(rotorGeo, rotorMat);
      r.position.set(x, 0.15, z);
      group.add(r);
      rotors.push(r);
    }
    const red = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: '#ff1a1a', toneMapped: false }));
    const blue = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: '#1a4dff', toneMapped: false }));
    red.position.set(0.2, -0.12, -0.3);
    blue.position.set(-0.2, -0.12, -0.3);
    group.add(red, blue);
    const spot = new THREE.SpotLight('#eaf6ff', 0, 60, 0.32, 0.5, 1.2);
    spot.castShadow = false;
    group.add(spot, spot.target);
    group.scale.setScalar(1.6); // a police drone is built to be seen from the street
    const cone = new THREE.Mesh(coneGeo, beamMat);
    cone.renderOrder = 3;
    scene.add(cone);
    group.visible = false;
    cone.visible = false;
    scene.add(group);
    pool.push({ group, rotors, red, blue, spot, cone, drone: null });
  }
  const tmp = new THREE.Vector3();
  const DOWN = new THREE.Vector3(0, -1, 0);
  return {
    // drones: the simulation's list; focus: Andrei's position; glow: the sky's night glow
    sync(drones, time, focus, glow = 0) {
      beamMat.uniforms.uStrength.value = 0.38 - glow * 0.2; // a day beam must show against the sun
      for (const slot of pool) if (slot.drone && !drones.includes(slot.drone)) slot.drone = null;
      for (const d of drones) {
        let slot = pool.find((s) => s.drone === d);
        if (!slot) {
          slot = pool.find((s) => !s.drone);
          if (!slot) continue;
          slot.drone = d;
        }
        slot.group.visible = true;
        slot.group.position.set(d.x, d.y, d.z);
        slot.group.rotation.set(d.mode === 'falling' ? d.spin * 0.05 : d.vz * 0.02, d.phase * 0.3, d.mode === 'falling' ? d.spin * 0.07 : -d.vx * 0.02);
        for (const r of slot.rotors) r.rotation.y = d.spin;
        const flash = Math.floor(time * 5 + d.id) % 2 === 0;
        slot.red.visible = flash;
        slot.blue.visible = !flash;
        const lit = d.sees && d.mode === 'hunt';
        slot.spot.intensity = lit ? 900 : 0;
        slot.spot.target.position.set(0, -1, 0);
        if (lit) slot.spot.target.position.set(focus.x - d.x, focus.y - d.y, focus.z - d.z);
        slot.cone.visible = lit;
        if (lit) {
          // the cone hangs from the drone to Andrei's feet, two metres wide where it lands
          tmp.set(focus.x - d.x, focus.y - d.y, focus.z - d.z);
          const len = tmp.length();
          slot.cone.position.set(d.x, d.y, d.z);
          slot.cone.scale.set(2.2, len, 2.2);
          slot.cone.quaternion.setFromUnitVectors(DOWN, tmp.normalize());
        }
      }
      for (const slot of pool) {
        if (slot.drone) continue;
        slot.group.visible = false;
        slot.cone.visible = false;
        slot.spot.intensity = 0;
      }
    },
  };
}
