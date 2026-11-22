// The GPS route: the shortest way along Ditbury's streets from Andrei to where he is going (the
// job's marker, a fare's kerb, the next race checkpoint), drawn as a line on the radar and on the
// full map, with the distance by road. Both ends are snapped to the nearest street; the way
// between is Dijkstra over the grid's crossings, U-turns allowed (a GPS does not know about
// traffic law either). A goal off the grid (a yacht, the pier) gets a last straight leg.
import { BLOCKS, PITCH, CITY_HALF, DIRS, roadCoord, nodeExists } from '../world/road-network.js';

const N = BLOCKS + 1;
const id = (k, m) => k * N + m;

// The nearest point on a street and the two crossings at the ends of that stretch of street,
// each with the distance along the street to it.
function snapToStreet(x, z) {
  const cx = Math.max(-CITY_HALF, Math.min(CITY_HALF, x));
  const cz = Math.max(-CITY_HALF, Math.min(CITY_HALF, z));
  const fk = (cx + CITY_HALF) / PITCH;
  const fm = (cz + CITY_HALF) / PITCH;
  const K = Math.round(fk);
  const M = Math.round(fm);
  if (Math.abs(cx - roadCoord(K)) <= Math.abs(cz - roadCoord(M))) {
    const m0 = Math.min(BLOCKS - 1, Math.floor(fm));
    return { at: { x: roadCoord(K), z: cz }, key: `v${K}.${m0}`, ends: [[K, m0, cz - roadCoord(m0)], [K, m0 + 1, roadCoord(m0 + 1) - cz]] };
  }
  const k0 = Math.min(BLOCKS - 1, Math.floor(fk));
  return { at: { x: cx, z: roadCoord(M) }, key: `h${k0}.${M}`, ends: [[k0, M, cx - roadCoord(k0)], [k0 + 1, M, roadCoord(k0 + 1) - cx]] };
}

const len = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

// The route as points from `from` to `goal`, and its length in metres.
export function planGpsRoute(from, goal) {
  const a = snapToStreet(from.x, from.z);
  const b = snapToStreet(goal.x, goal.z);
  let middle;
  if (a.key === b.key) middle = [a.at, b.at];
  else {
    const dist = new Float64Array(N * N).fill(Infinity);
    const prev = new Int32Array(N * N).fill(-1);
    const done = new Uint8Array(N * N);
    for (const [k, m, d] of a.ends) dist[id(k, m)] = Math.min(dist[id(k, m)], d);
    for (;;) {
      let best = -1;
      for (let i = 0; i < N * N; i++) if (!done[i] && dist[i] < Infinity && (best < 0 || dist[i] < dist[best])) best = i;
      if (best < 0) break;
      done[best] = 1;
      const k = Math.floor(best / N);
      const m = best % N;
      for (const d of DIRS) {
        if (!nodeExists(k + d.x, m + d.z)) continue;
        const j = id(k + d.x, m + d.z);
        if (dist[best] + PITCH < dist[j]) { dist[j] = dist[best] + PITCH; prev[j] = best; }
      }
    }
    const [ek, em] = b.ends.reduce((p, e) => (dist[id(e[0], e[1])] + e[2] < dist[id(p[0], p[1])] + p[2] ? e : p));
    const nodes = [];
    for (let i = id(ek, em); i >= 0; i = prev[i]) nodes.unshift({ x: roadCoord(Math.floor(i / N)), z: roadCoord(i % N) });
    middle = [a.at, ...nodes, b.at];
  }
  const points = [{ x: from.x, z: from.z }, ...middle, { x: goal.x, z: goal.z }]
    .filter((p, i, all) => i === 0 || Math.hypot(p.x - all[i - 1].x, p.z - all[i - 1].z) > 0.5);
  return { points, metres: Math.round(len(points)) };
}

// Replans only when Andrei moves to another stretch of street or the goal moves.
export function createGps() {
  let key = '';
  let route = null;
  return {
    update(from, goal, colour) {
      if (!goal) { key = ''; route = null; return null; }
      const k = `${snapToStreet(from.x, from.z).key}|${Math.round(goal.x / 4)},${Math.round(goal.z / 4)}`;
      if (k !== key) { key = k; route = planGpsRoute(from, goal); }
      // the first leg always starts where he is now
      route.points[0] = { x: from.x, z: from.z };
      route.metres = Math.round(len(route.points));
      route.colour = colour;
      return route;
    },
  };
}

// Draws the route on a 2D canvas already transformed to map pixels: `toPx(x, z)` → [px, py].
export function drawGpsRoute(g, route, toPx, width) {
  if (!route || route.points.length < 2) return;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const path = () => {
    g.beginPath();
    route.points.forEach((p, i) => {
      const [x, y] = toPx(p.x, p.z);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    });
  };
  path();
  g.strokeStyle = 'rgba(10, 12, 20, 0.85)';
  g.lineWidth = width + 4;
  g.stroke();
  path();
  g.strokeStyle = route.colour ?? '#ffe14d';
  g.lineWidth = width;
  g.stroke();
  g.restore();
}

export const roadDistance = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} KM` : `${Math.max(10, Math.round(m / 10) * 10)} M`);
