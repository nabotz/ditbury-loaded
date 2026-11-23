// Wheels for Ditbury's cars: a tyre turned on a lathe (rounded sidewalls, a flat tread), a rim
// with its lip, five spokes or a flat aero cover, a brake disc behind, and a centre cap. The
// spokes are on both faces, so one wheel serves either side of the car. One geometry per model,
// shared by every wheel of every car of that model.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';

// Rim colours per model: [spokes and lip, the dark of the wheel's insides, centre cap]
const RIMS = {
  sedan: { rim: '#c3c7cd', inner: '#2a2d31', cap: '#d8dbe0' },
  taxi: { rim: '#b7bbc1', inner: '#2a2d31', cap: '#d8dbe0' },
  hatch: { rim: '#d0d3d8', inner: '#2a2d31', cap: '#e4e6ea' },
  sports: { rim: '#34373c', inner: '#151619', cap: '#c22a2a', spokes: 7 },
  police: { rim: '#1e2126', inner: '#121316', cap: '#c9ccd1' },
  van: { rim: '#9ca2aa', inner: '#2a2d31', cap: '#c9ccd1', steel: true },
  truck: { rim: '#a9aeb5', inner: '#2a2d31', cap: '#c9ccd1', steel: true },
  robotaxi: { rim: '#e9eef2', inner: '#c7ced4', cap: '#13c6c6', aero: true },
  ghost: { rim: '#121417', inner: '#0b0c0e', cap: '#22e3ff', aero: true },
};

const turned = (geo) => geo.rotateZ(Math.PI / 2); // a lathe or cylinder about y, turned to roll about x

export function buildWheelGeometry(type, spec) {
  const style = RIMS[type] ?? RIMS.sedan;
  const r = spec.wheelR;
  const w = type === 'van' || type === 'truck' ? 0.26 : type === 'sports' || type === 'ghost' ? 0.3 : 0.24;
  const rim = r * 0.64;
  const b = new GeometryBuilder();
  const I = new THREE.Matrix4();
  // the tyre: bead, bulging sidewall, shoulder, tread, and back down the other side
  const h = w / 2;
  const profile = [
    [rim, -h + 0.01], [rim + 0.02, -h - 0.004], [r - 0.045, -h - 0.006], [r - 0.012, -h + 0.018], [r, -h + 0.05],
    [r, h - 0.05], [r - 0.012, h - 0.018], [r - 0.045, h + 0.006], [rim + 0.02, h + 0.004], [rim, h - 0.01],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  b.addGeometry(turned(new THREE.LatheGeometry(profile, 20)), I, '#17181a');
  // the wheel's insides and the brake disc
  b.addGeometry(turned(new THREE.CylinderGeometry(rim, rim, w * 0.7, 18)), I, style.inner);
  b.addGeometry(turned(new THREE.CylinderGeometry(rim * 0.78, rim * 0.78, w * 0.74, 16)), I, '#4a4d52');
  for (const s of [-1, 1]) {
    const face = s * w * 0.4;
    // the rim's lip
    b.addGeometry(new THREE.TorusGeometry(rim - 0.008, 0.014, 5, 20).rotateY(Math.PI / 2), new THREE.Matrix4().makeTranslation(face, 0, 0), style.rim);
    if (style.aero) {
      b.addGeometry(turned(new THREE.CylinderGeometry(rim - 0.012, rim - 0.03, 0.02, 18)), new THREE.Matrix4().makeTranslation(face, 0, 0), style.rim);
      b.addGeometry(new THREE.TorusGeometry(rim * 0.55, 0.008, 4, 18).rotateY(Math.PI / 2), new THREE.Matrix4().makeTranslation(face + s * 0.012, 0, 0), style.cap);
    } else {
      const n = style.spokes ?? 5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(face, Math.cos(a) * rim * 0.5, Math.sin(a) * rim * 0.5),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), a),
          new THREE.Vector3(1, 1, 1));
        b.addGeometry(new THREE.BoxGeometry(0.03, rim * 0.92, style.steel ? 0.07 : 0.045), m, style.rim);
      }
      if (style.steel) b.addGeometry(turned(new THREE.CylinderGeometry(rim * 0.5, rim * 0.5, 0.02, 12)), new THREE.Matrix4().makeTranslation(face, 0, 0), style.rim);
    }
    b.addGeometry(turned(new THREE.CylinderGeometry(rim * 0.2, rim * 0.24, 0.03, 10)), new THREE.Matrix4().makeTranslation(face + s * 0.012, 0, 0), style.cap);
  }
  return b.build();
}
