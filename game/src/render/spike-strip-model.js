// The DPD's spike strip, as the roadblocks lay it (ai/police-tactics.js): a hinged stinger across
// the road in yellow and black, two rows of steel spikes along it, and a reflective tag at each
// end. One mesh group per roadblock, made when the block goes up and dropped when it is gone.
import * as THREE from 'three';

const LENGTH = 13.2;
const DEPTH = 0.5;
const SPIKES_PER_ROW = 34;

function stripeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const g = c.getContext('2d');
  g.fillStyle = '#16181d';
  g.fillRect(0, 0, 256, 16);
  g.fillStyle = '#ffcc1a';
  for (let x = -16; x < 256; x += 32) {
    g.beginPath();
    g.moveTo(x, 16); g.lineTo(x + 12, 0); g.lineTo(x + 24, 0); g.lineTo(x + 12, 16);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

export function createSpikeStripArt(scene) {
  const base = new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: 0.6, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.3, metalness: 0.8 });
  const tagMat = new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff3b30', emissiveIntensity: 0.6 });
  const plank = new THREE.BoxGeometry(LENGTH, 0.06, DEPTH);
  const spike = new THREE.ConeGeometry(0.045, 0.16, 4);
  const tag = new THREE.BoxGeometry(0.35, 0.3, 0.12);
  const strips = new Map(); // roadblock id → group

  function build(strip) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(plank, base);
    body.position.y = 0.03;
    body.receiveShadow = true;
    group.add(body);
    const spikes = new THREE.InstancedMesh(spike, steel, SPIKES_PER_ROW * 2);
    const m = new THREE.Matrix4();
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < SPIKES_PER_ROW; i++) {
        m.makeTranslation(-LENGTH / 2 + 0.2 + (i * (LENGTH - 0.4)) / (SPIKES_PER_ROW - 1), 0.13, row ? 0.12 : -0.12);
        spikes.setMatrixAt(row * SPIKES_PER_ROW + i, m);
      }
    }
    group.add(spikes);
    for (const side of [-1, 1]) {
      const t = new THREE.Mesh(tag, tagMat);
      t.position.set(side * (LENGTH / 2 + 0.1), 0.15, 0);
      group.add(t);
    }
    // the strip runs across the road: along x when the road runs along z
    group.rotation.y = strip.acrossX ? 0 : Math.PI / 2;
    group.position.set(strip.x, 0.19, strip.z);
    scene.add(group);
    return group;
  }

  return {
    // blocks: sim.roadblocks.list
    sync(blocks) {
      for (const b of blocks) if (b.strip && !strips.has(b.id)) strips.set(b.id, build(b.strip));
      for (const [id, group] of strips) {
        if (blocks.some((b) => b.id === id)) continue;
        scene.remove(group);
        strips.delete(id);
      }
    },
  };
}
