// Glowing ground markers: the safehouse door (green), and later mission pick-ups and drop-offs.
// A pulsing ring plus a soft column of light, visible from down the street.
import * as THREE from 'three';

export function createMarkers(scene) {
  const markers = [];
  const ringGeo = new THREE.RingGeometry(1.2, 1.6, 32).rotateX(-Math.PI / 2);
  const beamGeo = new THREE.CylinderGeometry(1.35, 1.35, 6, 24, 1, true).translate(0, 3, 0);
  return {
    add(x, y, z, colour) {
      const group = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false });
      const beamMat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
      group.add(new THREE.Mesh(ringGeo, ringMat), new THREE.Mesh(beamGeo, beamMat));
      group.position.set(x, y + 0.05, z);
      scene.add(group);
      const marker = { group, ringMat, beamMat };
      markers.push(marker);
      return marker;
    },
    remove(marker) {
      scene.remove(marker.group);
      markers.splice(markers.indexOf(marker), 1);
    },
    // `focus` is Andrei: a column is for finding a place from down the street, so it fades out as
    // he closes in (gone within 8 m, whole from 22 m) and leaves the ring, which never hides a
    // guard he is fighting or a door he is standing at
    update(time, focus = null) {
      for (const m of markers) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 3);
        m.group.children[0].scale.setScalar(0.9 + pulse * 0.2);
        const d = focus ? Math.hypot(m.group.position.x - focus.x, m.group.position.z - focus.z) : Infinity;
        const near = Math.min(1, Math.max(0, (d - 8) / 14));
        m.beamMat.opacity = (0.12 + pulse * 0.1) * near;
        m.group.children[1].visible = near > 0;
      }
    },
  };
}
