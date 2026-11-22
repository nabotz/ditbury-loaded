// Low-poly guns built from boxes: the Bayline 9 pistol (brass trim), the Wasp SMG (yellow
// stripes) and the Breaker 12 shotgun (wood stock), plus the Kevlite vest and a box of rounds for
// pick-ups. A gun rides in a person's right hand, on the lower-arm bone, so it follows the aim
// pose; a pick-up spins over a glowing ring in its own colour.
import * as THREE from 'three';
import { GeometryBuilder } from './geometry-builder.js';
import { WEAPONS } from '../combat/weapons.js';

// Gun space: barrel along +z, grip down along -y, the hand at the origin.
const SHAPES = {
  pistol(b) {
    b.box(0, 0.03, 0.07, 0.045, 0.065, 0.22, '#2a2d33');
    b.box(0, 0.03, 0.185, 0.03, 0.03, 0.02, '#c9a24a');
    b.box(0, -0.05, -0.005, 0.04, 0.12, 0.055, '#1c1e22');
  },
  smg(b) {
    b.box(0, 0.03, 0.07, 0.06, 0.085, 0.3, '#24272c');
    b.box(0, 0.075, 0.07, 0.062, 0.012, 0.3, '#f2c230');
    b.box(0, 0.03, 0.27, 0.028, 0.028, 0.12, '#1a1c20');
    b.box(0, -0.08, 0.11, 0.034, 0.16, 0.045, '#f2c230');
    b.box(0, -0.05, -0.02, 0.04, 0.1, 0.05, '#1c1e22');
    b.box(0, 0.02, -0.15, 0.035, 0.05, 0.16, '#24272c');
  },
  shotgun(b) {
    b.box(0, 0.03, 0.06, 0.06, 0.085, 0.28, '#2a2d33');
    b.box(0, 0.05, 0.42, 0.038, 0.038, 0.48, '#1d2024');
    b.box(0, -0.01, 0.33, 0.055, 0.05, 0.17, '#8a5a33');
    b.box(0, -0.05, -0.02, 0.042, 0.1, 0.05, '#6b4428');
    b.box(0, 0.0, -0.22, 0.05, 0.1, 0.26, '#8a5a33');
  },
  armor(b) {
    b.box(0, 0, 0, 0.46, 0.52, 0.22, '#4a5d73');
    b.box(0, 0.1, 0.115, 0.3, 0.16, 0.02, '#e8eef5');
    for (const x of [-0.16, 0.16]) b.box(x, 0.3, 0, 0.08, 0.1, 0.2, '#3a4a5c');
  },
  ammo(b) {
    b.box(0, 0, 0, 0.26, 0.15, 0.17, '#5c6b3a');
    b.box(0, 0.03, 0.087, 0.2, 0.04, 0.005, '#f2c230');
  },
};

const MATERIAL = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5 });
const geoCache = new Map();
function geometryFor(kind) {
  if (!geoCache.has(kind)) {
    const b = new GeometryBuilder();
    SHAPES[kind](b);
    geoCache.set(kind, b.build());
  }
  return geoCache.get(kind);
}

export function buildGunMesh(kind) {
  const mesh = new THREE.Mesh(geometryFor(kind), MATERIAL);
  mesh.castShadow = true;
  return mesh;
}

// The gun in a body's right hand: at the wrist, barrel along the forearm (bone -y), grip along -z.
function holdIn(body, kind) {
  const mesh = buildGunMesh(kind);
  mesh.position.set(0, -0.33, 0.03);
  mesh.rotation.x = Math.PI / 2;
  body.rig.lowerArmR.add(mesh);
  return mesh;
}

const PICKUP_COLOURS = { pistol: '#ffd166', smg: '#ffd166', shotgun: '#ffd166', armor: '#5fb8ff', ammo: '#9be15d' };

function buildPickup(kind) {
  const group = new THREE.Group();
  const item = buildGunMesh(kind);
  item.scale.setScalar(kind === 'armor' ? 1 : 2.2);
  item.position.y = 0.75;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: PICKUP_COLOURS[kind] ?? '#ffd166', transparent: true, opacity: 0.85, toneMapped: false, side: THREE.DoubleSide }),
  );
  ring.position.y = 0.22;
  group.add(item, ring);
  return { group, item };
}

// Keeps the guns in hands and the pick-ups in the scene in step with the state.
export function createWeaponProps(scene) {
  let andreiGun = null;
  let andreiKind = null;
  const officerGuns = new Map();
  const pickups = new Map();
  return {
    sync(sim, andreiBody, time) {
      const p = sim.state.player;
      const kind = p.arsenal.current;
      if (kind !== andreiKind) {
        if (andreiGun) andreiGun.removeFromParent();
        andreiGun = WEAPONS[kind].melee ? null : holdIn(andreiBody, kind);
        andreiKind = kind;
      }
      if (andreiGun) andreiGun.visible = p.mode !== 'car'; // holstered while he rides a bike
      // DPD officers draw their Bayline 9 to fight; MADDOX SECURE carry Wasp SMGs on duty
      const arm = (o, gun, shown) => {
        if (!officerGuns.has(o)) officerGuns.set(o, holdIn(o.body, gun));
        officerGuns.get(o).visible = shown;
      };
      for (const o of sim.police.officers) arm(o, 'pistol', o.mode === 'gunfight');
      for (const g of sim.security.guards) arm(g, 'smg', g.mode === 'gunfight' || g.mode === 'post' || g.mode === 'escort');
      for (const o of officerGuns.keys()) if (!sim.police.officers.includes(o) && !sim.security.guards.includes(o)) officerGuns.delete(o);
      const items = sim.pickups.items;
      for (const it of items) {
        if (!pickups.has(it)) {
          const prop = buildPickup(it.drop ? 'ammo' : it.kind);
          prop.group.position.set(it.x, 0.18, it.z);
          scene.add(prop.group);
          pickups.set(it, prop);
        }
        const prop = pickups.get(it);
        prop.group.visible = !it.taken && Math.abs(it.x - p.x) < 160 && Math.abs(it.z - p.z) < 160;
        prop.item.rotation.y = time * 1.6;
        prop.item.position.y = 0.75 + Math.sin(time * 2.4) * 0.08;
      }
      for (const [it, prop] of pickups) {
        if (items.includes(it)) continue;
        scene.remove(prop.group);
        pickups.delete(it);
      }
    },
  };
}
