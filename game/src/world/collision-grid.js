// Static collision for the whole city: axis-aligned boxes (buildings, fences, container stacks,
// the city bounds) and circles (palms, posts), bucketed in a 16 m grid. People, cars and the
// camera are circles or rays tested against it.

const CELL = 16;

export function createCollisionGrid(city) {
  const boxes = city.colliders;
  const circles = city.circles;
  const cells = new Map();
  const key = (cx, cz) => cx * 73856093 ^ cz * 19349663;
  const insert = (minX, minZ, maxX, maxZ, ref) => {
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const k = key(cx, cz);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(ref);
      }
    }
  };
  boxes.forEach((b, i) => insert(b.minX, b.minZ, b.maxX, b.maxZ, i));
  circles.forEach((c, i) => insert(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, ~i));

  const seen = new Uint32Array(boxes.length + circles.length);
  let stamp = 1;
  const gather = (minX, minZ, maxX, maxZ, visit) => {
    stamp++;
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++) {
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) {
        const list = cells.get(key(cx, cz));
        if (!list) continue;
        for (const ref of list) {
          const slot = ref >= 0 ? ref : boxes.length + ~ref;
          if (seen[slot] === stamp) continue;
          seen[slot] = stamp;
          visit(ref);
        }
      }
    }
  };

  const hit = { x: 0, z: 0, nx: 0, nz: 0, depth: 0 };

  return {
    // Pushes a circle out of everything it overlaps. Returns the deepest contact or null.
    resolveCircle(x, z, r) {
      let px = x;
      let pz = z;
      let deepest = 0;
      let nx = 0;
      let nz = 0;
      gather(x - r, z - r, x + r, z + r, (ref) => {
        let dx;
        let dz;
        let pen;
        if (ref >= 0) {
          const b = boxes[ref];
          const cx = Math.max(b.minX, Math.min(px, b.maxX));
          const cz = Math.max(b.minZ, Math.min(pz, b.maxZ));
          dx = px - cx;
          dz = pz - cz;
          const d2 = dx * dx + dz * dz;
          if (d2 > r * r) return;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            dx /= d; dz /= d; pen = r - d;
          } else {
            // centre inside the box: leave by the nearest face
            const faces = [px - b.minX, b.maxX - px, pz - b.minZ, b.maxZ - pz];
            const m = faces.indexOf(Math.min(...faces));
            dx = [-1, 1, 0, 0][m]; dz = [0, 0, -1, 1][m]; pen = faces[m] + r;
          }
        } else {
          const c = circles[~ref];
          dx = px - c.x;
          dz = pz - c.z;
          const d = Math.hypot(dx, dz);
          const rr = r + c.r;
          if (d >= rr || d < 1e-6) return;
          dx /= d; dz /= d; pen = rr - d;
        }
        px += dx * pen;
        pz += dz * pen;
        if (pen > deepest) { deepest = pen; nx = dx; nz = dz; }
      });
      if (deepest === 0) return null;
      hit.x = px; hit.z = pz; hit.nx = nx; hit.nz = nz; hit.depth = deepest;
      return hit;
    },

    // First hit along a segment, as a fraction 0..1 of its length (1 when clear). Boxes only:
    // palms do not block sight lines or the camera.
    raycast(x0, z0, x1, z1, height = 0) {
      let best = 1;
      const dx = x1 - x0;
      const dz = z1 - z0;
      gather(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), (ref) => {
        if (ref < 0) return;
        const b = boxes[ref];
        if (height > 0 && b.top !== undefined && b.top < height) return;
        let tmin = 0;
        let tmax = best;
        for (const [o, d, lo, hi] of [[x0, dx, b.minX, b.maxX], [z0, dz, b.minZ, b.maxZ]]) {
          if (Math.abs(d) < 1e-9) {
            if (o < lo || o > hi) return;
          } else {
            let t1 = (lo - o) / d;
            let t2 = (hi - o) / d;
            if (t1 > t2) [t1, t2] = [t2, t1];
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return;
          }
        }
        if (tmin < best) best = tmin;
      });
      return best;
    },
  };
}
