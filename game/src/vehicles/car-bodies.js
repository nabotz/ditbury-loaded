// The bodywork of every car in Ditbury, shaped in code. Each model is a side profile: a lower
// body (bumpers, bonnet, sills, boot) with its wheel arches cut out, and a greenhouse (pillars
// and roof) above the belt line. Both are extruded across the car with rounded edges, then bent:
// the greenhouse leans in towards the roof (tumblehome), the corners round off in plan, and the
// bonnet, boot and roof are crowned. Windows are panes laid on the greenhouse with a black seal
// round each, split by the B-pillar, so the pillars are the body colour between them.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';

// Profiles in [forward, up] metres, front at +forward. `lower` runs from the rear bottom over
// the top to the front bottom (a third value of 1 keeps a corner sharp); `glass` is the
// greenhouse from the rear of the belt over the roof to the base of the windscreen; `bPillar`
// splits the side windows (two-door cars have none); `cab` cars carry their windows in the body.
export const CAR_SHAPES = {
  sedan: {
    lower: [[-2.3, 0.3], [-2.33, 0.56], [-2.3, 0.84], [-2.08, 0.95], [-1.6, 0.98], [0.95, 0.93], [1.65, 0.86], [2.17, 0.79], [2.33, 0.64], [2.34, 0.44], [2.3, 0.3]],
    glass: [[-1.66, 0.96], [-0.98, 1.4], [0.12, 1.42], [1.0, 0.92]], bPillar: -0.36,
  },
  sports: {
    lower: [[-2.2, 0.27], [-2.25, 0.5], [-2.2, 0.76], [-1.98, 0.85], [-1.55, 0.87], [0.62, 0.8], [1.45, 0.72], [2.05, 0.63], [2.24, 0.52], [2.25, 0.37], [2.2, 0.27]],
    glass: [[-1.78, 0.86], [-0.92, 1.16], [-0.22, 1.18], [0.68, 0.79]], spoiler: true,
  },
  hatch: {
    lower: [[-1.97, 0.3], [-2.0, 0.58], [-1.98, 0.88], [-1.9, 0.93], [0.86, 0.88], [1.42, 0.82], [1.85, 0.75], [2.0, 0.6], [2.0, 0.42], [1.97, 0.3]],
    glass: [[-1.93, 0.92], [-1.76, 1.42], [0.12, 1.44], [0.9, 0.88]], bPillar: -0.28,
  },
  van: {
    lower: [[-2.5, 0.35], [-2.53, 0.8], [-2.5, 1.96], [-2.38, 2.02], [0.9, 2.02], [1.5, 1.96], [2.22, 1.1], [2.44, 1.0], [2.53, 0.78], [2.53, 0.46], [2.5, 0.35]],
    cab: { screen: [[2.24, 1.08], [1.52, 1.94]], side: [[2.17, 1.12], [1.52, 1.9], [0.98, 1.9], [0.98, 1.12]] },
  },
  truck: {
    lower: [[-2.8, 0.42], [-2.84, 0.7], [-2.8, 1.0, 1], [-0.74, 1.0, 1], [-0.74, 1.22, 1], [1.28, 1.22], [2.52, 1.15], [2.78, 0.98], [2.84, 0.64], [2.8, 0.42]],
    glass: [[-0.72, 1.2], [-0.58, 1.97], [0.62, 1.96], [1.32, 1.2]], bed: true,
  },
  robotaxi: {
    lower: [[-2.33, 0.32], [-2.36, 0.62], [-2.3, 0.9], [-1.88, 0.99], [1.15, 0.97], [1.85, 0.9], [2.28, 0.76], [2.36, 0.56], [2.33, 0.32]],
    glass: [[-1.92, 0.98], [-1.42, 1.51], [0.48, 1.53], [1.2, 0.96]], bPillar: -0.45, slimPillars: true,
  },
  ghost: {
    lower: [[-2.28, 0.28], [-2.32, 0.5], [-2.3, 0.77], [-2.02, 0.86], [0.4, 0.82], [1.3, 0.7], [1.92, 0.61], [2.3, 0.46], [2.32, 0.31], [2.28, 0.28]],
    glass: [[-2.06, 0.85], [-1.18, 1.23], [0.08, 1.22], [1.26, 0.68]], canopy: true,
  },
};
CAR_SHAPES.taxi = CAR_SHAPES.sedan;
CAR_SHAPES.police = {
  ...CAR_SHAPES.sedan,
  lower: CAR_SHAPES.sedan.lower.map(([f, u]) => [f * 1.05, u]),
  glass: CAR_SHAPES.sedan.glass.map(([f, u]) => [f * 1.05, u]),
  bPillar: -0.38,
};

const BODY_BEVEL = 0.06;
const GLASS_BEVEL = 0.035;

// Rounds a polyline by cutting corners (Chaikin), keeping the ends and any corner marked sharp.
function rounded(points, passes = 2) {
  let pts = points;
  for (let k = 0; k < passes; k++) {
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      // each soft corner is replaced by two points a quarter of the way along its two edges
      if (i > 0 && !a[2]) out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      if (i < pts.length - 2 && !b[2]) out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      else out.push(b);
    }
    pts = out;
  }
  return pts;
}

// The lower body's outline: the rounded top, then the sill with an arch over each wheel.
function lowerShape(P, spec) {
  const top = rounded(P.lower);
  const s = new THREE.Shape();
  const sill = P.lower[0][1];
  const R = spec.wheelR + 0.11;
  const dy = sill - spec.wheelR;
  const dx = Math.sqrt(Math.max(0.01, R * R - dy * dy));
  const a0 = Math.atan2(dy, dx);
  const front = top[top.length - 1];
  s.moveTo(front[0], front[1]);
  for (const wz of [spec.wheelbase / 2, -spec.wheelbase / 2]) {
    s.lineTo(wz + dx, sill);
    s.absarc(wz, spec.wheelR, R, a0, Math.PI - a0, false);
  }
  for (const p of top) s.lineTo(p[0], p[1]);
  return s;
}

function extrudeProfile(shape, width, bevel, curveSegments = 10) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments });
  geo.translate(0, 0, -(width - 2 * bevel) / 2);
  geo.rotateY(-Math.PI / 2); // profile forward becomes +z, the extrusion becomes the car's width
  return geo;
}

// Polygon helpers in the profile plane ([forward, up]); polygons are convex.
function area(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i]; const q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a / 2;
}
// Moves each edge inwards by its own distance and returns the new corners.
function inset(poly, dists) {
  const ccw = area(poly) > 0 ? 1 : -1;
  const lines = poly.map((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const dx = q[0] - p[0]; const dy = q[1] - p[1]; const len = Math.hypot(dx, dy);
    const nx = (-dy / len) * ccw; const ny = (dx / len) * ccw;
    const d = dists[i % dists.length];
    return { p: [p[0] + nx * d, p[1] + ny * d], d: [dx, dy] };
  });
  return lines.map((l, i) => {
    const m = lines[(i + lines.length - 1) % lines.length];
    const den = m.d[0] * l.d[1] - m.d[1] * l.d[0];
    const t = ((l.p[0] - m.p[0]) * l.d[1] - (l.p[1] - m.p[1]) * l.d[0]) / den;
    return [m.p[0] + m.d[0] * t, m.p[1] + m.d[1] * t];
  });
}
// Keeps the part of a polygon on one side of a vertical line forward = c (keep > c if side > 0).
function clip(poly, c, side) {
  const inside = (p) => (p[0] - c) * side >= 0;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]; const q = poly[(i + 1) % poly.length];
    if (inside(p)) out.push(p);
    if (inside(p) !== inside(q)) { const t = (c - p[0]) / (q[0] - p[0]); out.push([c, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}

// Side windows from the greenhouse outline, less the pillars, split at the B-pillar.
function sideWindows(P) {
  const g = P.glass; // rear belt, rear roof, front roof, front belt
  const poly = [g[0], g[3], g[2], g[1]]; // belt, A-pillar, roof, C-pillar
  const thin = P.slimPillars ? 0.6 : 1;
  const opening = inset(poly, [0.03, 0.075 * thin, 0.055, 0.1 * thin]);
  if (P.bPillar === undefined) return [opening];
  const half = 0.05 * thin;
  return [clip(opening, P.bPillar + half, 1), clip(opening, P.bPillar - half, -1)].filter((w) => w.length >= 3);
}

// A pane over the slope from a to b (profile points), inset at both ends, across the car.
function slopePane(B, a, b, halfWidth, lift, colour, margin = 0.06) {
  const dx = b[0] - a[0]; const dy = b[1] - a[1]; const len = Math.hypot(dx, dy);
  let nx = dy / len; let ny = -dx / len;
  // outwards: away from a point low in the middle of the car
  if (nx * (a[0] + b[0]) / 2 + ny * ((a[1] + b[1]) / 2 - 0.6) < 0) { nx = -nx; ny = -ny; }
  const at = (t) => [a[0] + dx * t + nx * lift, a[1] + dy * t + ny * lift];
  const [p, q] = [at(margin / len * 1.4), at(1 - margin / len)];
  B.polygon([[-halfWidth, p[1], p[0]], [halfWidth, p[1], p[0]], [halfWidth, q[1], q[0]], [-halfWidth, q[1], q[0]]], [0, ny, nx], colour);
}

// The bend applied to every vertex of a body: tumblehome above the belt, rounded corners in
// plan, a crowned bonnet, boot and roof.
function bender(P, spec) {
  const L = spec.length / 2 + 0.1;
  const W = spec.width / 2;
  const belt = P.glass ? Math.min(P.glass[0][1], P.glass[3][1]) : (P.cab ? P.cab.side[0][1] : 1);
  const roof = P.glass ? Math.max(P.glass[1][1], P.glass[2][1]) : spec.height;
  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  return (x, y, z) => {
    let k = 1 - 0.065 * smooth(0.6, 1.0, Math.abs(z) / L) ** 2;
    if (!P.cab) k *= 1 - 0.17 * smooth(belt, roof, y);
    const across = Math.min(1, Math.abs(x) / W);
    const crown = 0.035 * (1 - across * across) * smooth(belt - 0.3, belt, y);
    return [x * k, y + crown, z];
  };
}

// Applies the bend, then works out normals again: smooth across gentle curves, sharp across
// creases (a box's edge, the step from the side to the bevel).
function finish(builder, bend, crease = 0.6) {
  const g = builder.build();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...bend(p.getX(i), p.getY(i), p.getZ(i)));
  smoothNormals(g, crease);
  g.computeBoundingSphere();
  return g;
}

export function smoothNormals(g, crease) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const faces = [];
  const a = new THREE.Vector3(); const b = new THREE.Vector3(); const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    faces.push(new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)));
  }
  const key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  const shared = new Map();
  for (let i = 0; i < p.count; i++) { const k = key(i); if (!shared.has(k)) shared.set(k, []); shared.get(k).push(i); }
  const sum = new THREE.Vector3();
  const cos = Math.cos(crease);
  for (const group of shared.values()) {
    for (const i of group) {
      const own = faces[(i / 3) | 0];
      const ownN = own.clone().normalize();
      sum.set(0, 0, 0);
      for (const j of group) {
        const f = faces[(j / 3) | 0];
        if (f.clone().normalize().dot(ownN) >= cos) sum.add(f);
      }
      if (sum.lengthSq() === 0) sum.copy(ownN);
      sum.normalize();
      n.setXYZ(i, sum.x, sum.y, sum.z);
    }
  }
  n.needsUpdate = true;
}

// Everything that is shaped from the profile, as builders the model adds its own parts to before
// `finish` bends them all alike: painted body, window glass, the black seals, and where things
// sit (belt, roof, windscreen, the nose and tail at a height) for the rest of the model to use.
export function bodyParts(type, spec) {
  const P = CAR_SHAPES[type];
  const W = spec.width;
  const bend = bender(P, spec);
  const paint = new GeometryBuilder();
  const glass = new GeometryBuilder();
  const seals = new GeometryBuilder();
  paint.addGeometry(extrudeProfile(lowerShape(P, spec), W, BODY_BEVEL), new THREE.Matrix4(), '#ffffff');
  const Wg = W - 0.2;
  if (P.glass) {
    const gs = new THREE.Shape(P.glass.map(([f, u]) => new THREE.Vector2(f, u)));
    (P.canopy ? glass : paint).addGeometry(extrudeProfile(gs, Wg, GLASS_BEVEL, 4), new THREE.Matrix4(), P.canopy ? '#ffffff' : '#ffffff');
    if (!P.canopy) {
      const lift = GLASS_BEVEL;
      for (const s of [-1, 1]) {
        for (const w of sideWindows(P)) {
          seals.polygon(w.map(([f, u]) => [s * (Wg / 2 + 0.003), u, f]), [s, 0, 0], '#0d0f12');
          glass.polygon(inset(w, [0.016]).map(([f, u]) => [s * (Wg / 2 + 0.006), u, f]), [s, 0, 0], '#ffffff');
        }
      }
      // windscreen and rear window, each with its seal
      const g = P.glass;
      slopePane(seals, g[3], g[2], Wg / 2 - 0.06, lift + 0.003, '#0d0f12', 0.03);
      slopePane(glass, g[3], g[2], Wg / 2 - 0.08, lift + 0.006, '#ffffff', 0.05);
      slopePane(seals, g[0], g[1], Wg / 2 - 0.08, lift + 0.003, '#0d0f12', 0.03);
      slopePane(glass, g[0], g[1], Wg / 2 - 0.1, lift + 0.006, '#ffffff', 0.06);
    }
  }
  if (P.cab) {
    // the van's cab: the windscreen and door windows sit on the body itself
    const side = W / 2 + 0.003;
    slopePane(seals, P.cab.screen[0], P.cab.screen[1], W / 2 - 0.12, BODY_BEVEL + 0.003, '#0d0f12', 0.03);
    slopePane(glass, P.cab.screen[0], P.cab.screen[1], W / 2 - 0.14, BODY_BEVEL + 0.006, '#ffffff', 0.05);
    for (const s of [-1, 1]) {
      seals.polygon(P.cab.side.map(([f, u]) => [s * side, u, f]), [s, 0, 0], '#0d0f12');
      glass.polygon(inset(P.cab.side, [0.018]).map(([f, u]) => [s * (side + 0.003), u, f]), [s, 0, 0], '#ffffff');
    }
  }
  const top = P.glass ? P.glass.slice(1, 3) : [[P.cab.side[2][0], spec.height], [P.cab.side[1][0], spec.height]];
  return {
    shape: P, bend, paint, glass, trim: seals,
    belt: P.glass ? P.glass[3][1] : P.cab.side[0][1],
    // the roof: its height on top of the crown, and the middle of it front to back
    roof: { y: Math.max(top[0][1], top[1][1]) + (P.glass ? GLASS_BEVEL : BODY_BEVEL) + 0.03, z: (top[0][0] + top[1][0]) / 2, front: top[1][0], back: top[0][0] },
    windscreen: P.glass ? P.glass[3][0] : P.cab.screen[0][0],
    // the profile's front and back faces at a height, for lamps, plates and grilles
    noseAt: (u) => reach(P.lower, u, 1) + BODY_BEVEL,
    tailAt: (u) => reach(P.lower, u, -1) - BODY_BEVEL,
  };
}

// How far forward (side 1) or back (side -1) the rounded outline reaches at height u.
function reach(points, height, side) {
  const top = rounded(points);
  // below the sill or above the roof, the nearest height the outline has
  const ys = top.map((p) => p[1]);
  const u = Math.min(Math.max(...ys) - 1e-4, Math.max(Math.min(...ys) + 1e-4, height));
  let best = side > 0 ? -Infinity : Infinity;
  for (let i = 1; i < top.length; i++) {
    const [a, b] = [top[i - 1], top[i]];
    if ((a[1] - u) * (b[1] - u) > 0) continue;
    const t = (u - a[1]) / (b[1] - a[1] || 1);
    const f = a[0] + (b[0] - a[0]) * t;
    best = side > 0 ? Math.max(best, f) : Math.min(best, f);
  }
  return best;
}

export { finish };
