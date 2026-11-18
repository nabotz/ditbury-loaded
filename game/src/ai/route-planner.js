// Routes over Ditbury's street grid for drivers who know where they are going: a Glide robotaxi
// taking a fare to the address on Andrei's phone, HYPERFLOP's Ghost lapping its tower. The route
// is the same lane runs and turn paths traffic drives, so a planned car obeys the same lights and
// gaps; it is chosen breadth first over the crossings, never with a U-turn, and enters the
// destination's street from the end that leads straight to it.
import { BLOCKS, CITY_HALF, PITCH, DIRS, exitsFrom, laneRun, turnPath, nodePos, laneOffset } from '../world/road-network.js';

const cell = (v) => (v + CITY_HALF) / PITCH;
const dirOf = (dx, dz) => DIRS.find((d) => d.x === Math.sign(dx) && d.z === Math.sign(dz));
const opposite = (a, b) => a.x === -b.x && a.z === -b.z;
const key = (k, m) => k * 100 + m;

// The street a point is on: its end crossings A and B and the direction from A to B.
export function streetOf(x, z) {
  const k = Math.round(cell(x));
  const m = Math.round(cell(z));
  if (Math.abs(x - nodePos(k, 0).x) < Math.abs(z - nodePos(0, m).z)) {
    const a = Math.max(0, Math.min(BLOCKS - 1, Math.floor(cell(z))));
    return { A: [k, a], B: [k, a + 1], ab: dirOf(0, 1) };
  }
  const a = Math.max(0, Math.min(BLOCKS - 1, Math.floor(cell(x))));
  return { A: [a, m], B: [a + 1, m], ab: dirOf(1, 0) };
}

// Beside the goal, in the lane of a car driving `dir` along the goal's street.
function besideGoal(goal, street, dir, lane) {
  const c = nodePos(street.A[0], street.A[1]);
  const off = laneOffset(dir, lane);
  return dir.axis === 'x' ? { x: goal.x, z: c.z + off.z, last: true } : { x: c.x + off.x, z: goal.z, last: true };
}

// The crossing ahead of a car on the grid and the direction it is travelling.
function crossingAhead(car) {
  const fx = Math.sin(car.heading);
  const fz = Math.cos(car.heading);
  const dir = Math.abs(fx) > Math.abs(fz) ? dirOf(fx, 0) : dirOf(0, fz);
  let k = Math.round(cell(car.x));
  let m = Math.round(cell(car.z));
  if (dir.axis === 'x') k = dir.x > 0 ? Math.floor(cell(car.x) + 0.15) + 1 : Math.ceil(cell(car.x) - 0.15) - 1;
  else m = dir.z > 0 ? Math.floor(cell(car.z) + 0.15) + 1 : Math.ceil(cell(car.z) - 0.15) - 1;
  return { k: Math.max(0, Math.min(BLOCKS, k)), m: Math.max(0, Math.min(BLOCKS, m)), dir };
}

// Waypoints from a car to beside `goal`, ready for traffic.js to drive (stop lines carry the
// crossing and axis so red lights are obeyed).
export function planRoute(car, goal, lane = 1) {
  const s = crossingAhead(car);
  const target = streetOf(goal.x, goal.z);
  const here = streetOf(car.x, car.z);
  const ahead = (goal.x - car.x) * Math.sin(car.heading) + (goal.z - car.z) * Math.cos(car.heading);
  if (here.A.join() === target.A.join() && here.B.join() === target.B.join() && ahead > 10) return [besideGoal(goal, target, s.dir, lane)];
  const prev = new Map([[key(s.k, s.m), { from: null, dir: s.dir }]]);
  const queue = [[s.k, s.m]];
  while (queue.length) {
    const [k, m] = queue.shift();
    const inDir = prev.get(key(k, m)).dir;
    for (const d of exitsFrom(k, m)) {
      if (opposite(d, inDir) || prev.has(key(k + d.x, m + d.z))) continue;
      prev.set(key(k + d.x, m + d.z), { from: [k, m], dir: d });
      queue.push([k + d.x, m + d.z]);
    }
  }
  const depth = (n) => { let d = 0; for (let c = n; c; c = prev.get(key(c[0], c[1])).from) d++; return d; };
  const ends = [[target.A, target.ab], [target.B, DIRS.find((d) => opposite(d, target.ab))]]
    .filter(([n, out]) => prev.has(key(n[0], n[1])) && !opposite(prev.get(key(n[0], n[1])).dir, out) && exitsFrom(n[0], n[1]).includes(out))
    .sort((a, b) => depth(a[0]) - depth(b[0]));
  const [endNode, out] = ends[0] ?? [target.A, target.ab];
  const nodes = [];
  for (let c = endNode; c; c = prev.get(key(c[0], c[1]))?.from) nodes.unshift(c);
  const first = laneRun(s.k - s.dir.x, s.m - s.dir.z, s.dir, lane);
  const route = [{ x: first.to.x, z: first.to.z, stop: true, k: s.k, m: s.m, axis: s.dir.axis }];
  let inDir = s.dir;
  nodes.forEach(([k, m], i) => {
    const next = i < nodes.length - 1 ? dirOf(nodes[i + 1][0] - k, nodes[i + 1][1] - m) : out;
    for (const p of turnPath(k, m, inDir, next, lane)) route.push({ x: p.x, z: p.z, turn: next !== inDir });
    if (i < nodes.length - 1) {
      const run = laneRun(k, m, next, lane);
      route.push({ x: run.to.x, z: run.to.z, stop: true, k: run.next.k, m: run.next.m, axis: next.axis });
    }
    inDir = next;
  });
  route.push(besideGoal(goal, target, out, lane));
  return route;
}

// A turn rule for laps round block (i, j), clockwise seen from above: at each of its four corner
// crossings, take the street that keeps the block on the right. Elsewhere, head for the block.
export function lapsAround(i, j) {
  const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
  const along = [dirOf(1, 0), dirOf(0, 1), dirOf(-1, 0), dirOf(0, -1)];
  return (k, m, inDir) => {
    const c = corners.findIndex(([a, b]) => a === k && b === m);
    if (c >= 0) return along[c];
    const options = exitsFrom(k, m).filter((d) => !opposite(d, inDir));
    let best = options[0];
    let bestD = Infinity;
    for (const d of options) {
      const dist = Math.hypot(k + d.x - (i + 0.5), m + d.z - (j + 0.5));
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  };
}
