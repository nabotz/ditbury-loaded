// A test driver for play-tests: it plays Ditbury with the keys a player presses (W/A/S/D) through
// `input.script`, never by moving Andrei or his car directly. The functions below run inside the
// page (sent over as source text), so they use only their arguments; `mods` carries the game's
// own road-network.js and traffic.js, whose lane paths and pure-pursuit maths the driver reads
// the way a player reads the road.
//
//   walkTo(g, {x, z}, arrive, maxSteps)            on foot: turn the camera, hold W (Shift when far)
//   driveTo(g, mods, {x, z}, arrive, maxSteps, opts)
//       plan crossings to the goal, follow the right-hand lane, ease the wheel in and out with
//       taps, slow for corners, stop at red lights, behind cars and for people in the road, back
//       out when wedged, and stop beside the goal (on the goal's street, in our lane). opts.flee
//       drives away from the DPD and returns once the stars are gone; opts.path drives straight
//       through a few points (inside a yard); opts.top caps the speed.
// Both return a short report: arrived or not, steps used, where Andrei ended up.

export function walkTo(g, target, arrive = 1.2, maxSteps = 3000) {
  const p = g.state.player;
  let steps = 0;
  for (; steps < maxSteps; steps++) {
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    if (Math.hypot(dx, dz) < arrive || g.state.phase !== 'play') break;
    g.cam.yaw = Math.atan2(dx, dz);
    g.input.script = { forward: 1, sprint: Math.hypot(dx, dz) > 6 };
    g.tick();
  }
  g.input.script = null;
  return { arrived: Math.hypot(target.x - p.x, target.z - p.z) < arrive, steps, at: [Math.round(p.x), Math.round(p.z)] };
}

export function driveTo(g, mods, target, arrive = 6, maxSteps = 4000, opts = {}) {
  const { road, traffic } = mods;
  const N = road.BLOCKS;
  const LANE = 0; // the inner lane: further from the kerb, its palms and its pedestrians
  const p = g.state.player;
  const sim = g.sim;
  const dirOf = (dx, dz) => road.DIRS.find((d) => d.x === Math.sign(dx) && d.z === Math.sign(dz));
  const cell = (v) => (v + road.CITY_HALF) / road.PITCH;
  // the crossing ahead of the car and the direction it is driving in
  const startOf = (car) => {
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const dir = Math.abs(fx) > Math.abs(fz) ? dirOf(Math.sign(fx), 0) : dirOf(0, Math.sign(fz));
    let k = Math.round(cell(car.x));
    let m = Math.round(cell(car.z));
    if (dir.axis === 'x') k = dir.x > 0 ? Math.floor(cell(car.x) + 0.15) + 1 : Math.ceil(cell(car.x) - 0.15) - 1;
    else m = dir.z > 0 ? Math.floor(cell(car.z) + 0.15) + 1 : Math.ceil(cell(car.z) - 0.15) - 1;
    k = Math.max(0, Math.min(N, k));
    m = Math.max(0, Math.min(N, m));
    return { k, m, dir };
  };
  // the goal's own street: its two end crossings A and B, and the direction from A to B
  const segmentOf = (pt) => {
    const k = Math.round(cell(pt.x));
    const m = Math.round(cell(pt.z));
    const onZStreet = Math.abs(pt.x - road.nodePos(k, 0).x) < Math.abs(pt.z - road.nodePos(0, m).z);
    if (onZStreet) {
      const a = Math.max(0, Math.min(N - 1, Math.floor(cell(pt.z))));
      return { A: [k, a], B: [k, a + 1], ab: dirOf(0, 1) };
    }
    const a = Math.max(0, Math.min(N - 1, Math.floor(cell(pt.x))));
    return { A: [a, m], B: [a + 1, m], ab: dirOf(1, 0) };
  };
  const lanePoint = (pt, seg, out) => {
    const c = road.nodePos(seg.A[0], seg.A[1]);
    const off = road.laneOffset(out, LANE);
    return out.axis === 'x' ? { x: pt.x, z: c.z + off.z, last: true } : { x: c.x + off.x, z: pt.z, last: true };
  };
  // lane waypoints: over the crossings (breadth first) to whichever end of the goal's street lets
  // the car drive into it without a U-turn, then along that street to beside the goal
  const plan = (car, goal) => {
    const s = startOf(car);
    const seg = segmentOf(goal);
    const back = (d) => road.DIRS.find((e) => e.x === -d.x && e.z === -d.z);
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const here = segmentOf(car);
    if (here.A.join() === seg.A.join() && here.B.join() === seg.B.join() && (goal.x - car.x) * fx + (goal.z - car.z) * fz > 8) {
      return [lanePoint(goal, seg, s.dir)]; // already on the goal's street, goal ahead
    }
    const key = (k, m) => `${k},${m}`;
    const prev = new Map([[key(s.k, s.m), { from: null, dir: s.dir }]]);
    const queue = [[s.k, s.m]];
    while (queue.length) {
      const [k, m] = queue.shift();
      const inDir = prev.get(key(k, m)).dir;
      for (const d of road.exitsFrom(k, m)) {
        if (d.x === -inDir.x && d.z === -inDir.z) continue; // never a U-turn
        const nk = k + d.x;
        const nm = m + d.z;
        if (prev.has(key(nk, nm))) continue;
        prev.set(key(nk, nm), { from: [k, m], dir: d });
        queue.push([nk, nm]);
      }
    }
    const ends = [[seg.A, seg.ab], [seg.B, back(seg.ab)]].filter(([n, out]) => {
      const at = prev.get(key(n[0], n[1]));
      return at && !(at.dir.x === -out.x && at.dir.z === -out.z) && road.exitsFrom(n[0], n[1]).includes(out);
    });
    const depth = (n) => { let d = 0; for (let c = n; c; c = prev.get(key(c[0], c[1])).from) d++; return d; };
    ends.sort((a, b) => depth(a[0]) - depth(b[0]));
    const [endNode, out] = ends[0] ?? [seg.A, seg.ab];
    const nodes = [];
    for (let c = endNode; c; c = prev.get(key(c[0], c[1]))?.from) nodes.unshift(c);
    const route = [];
    const first = road.laneRun(s.k - s.dir.x, s.m - s.dir.z, s.dir, LANE);
    route.push({ x: first.to.x, z: first.to.z, k: s.k, m: s.m, axis: s.dir.axis, stop: true });
    let inDir = s.dir;
    for (let i = 0; i < nodes.length; i++) {
      const [k, m] = nodes[i];
      const next = i < nodes.length - 1 ? dirOf(nodes[i + 1][0] - k, nodes[i + 1][1] - m) : out;
      for (const pt of road.turnPath(k, m, inDir, next, LANE)) route.push({ x: pt.x, z: pt.z, turn: next !== inDir });
      if (i < nodes.length - 1) {
        const run = road.laneRun(k, m, next, LANE);
        route.push({ x: run.to.x, z: run.to.z, k: run.next.k, m: run.next.m, axis: next.axis, stop: true });
      }
      inDir = next;
    }
    route.push(lanePoint(goal, seg, out));
    return route;
  };

  // opts.path: drive straight through these points instead (yards and driveways off the grid)
  let goal = target ?? { x: p.x, z: p.z };
  let route = opts.path ? opts.path.map((pt, i) => ({ x: pt.x, z: pt.z, last: i === opts.path.length - 1 })) : opts.flee ? [] : plan(p.car, goal);
  let stuck = 0;
  let reverse = 0;
  let replan = 0;
  let steps = 0;
  const report = (arrived) => {
    g.input.script = null;
    return { arrived, steps, at: [Math.round(p.x), Math.round(p.z)], stars: g.state.wanted.stars, health: p.car ? Math.round(p.car.health) : null, phase: g.state.phase };
  };
  for (; steps < maxSteps; steps++) {
    if (g.state.phase !== 'play' || p.mode !== 'car') return report(false);
    const car = p.car;
    if (opts.flee) {
      if (g.state.wanted.stars === 0) return report(true);
      if (--replan <= 0) {
        let near = null;
        let nd = 1e9;
        for (const u of sim.police.units) { const d = Math.hypot(u.x - p.x, u.z - p.z); if (d < nd) { nd = d; near = u; } }
        const ax = near ? p.x - near.x : Math.sin(car.heading);
        const az = near ? p.z - near.z : Math.cos(car.heading);
        const l = Math.hypot(ax, az) || 1;
        goal = { x: Math.max(-430, Math.min(430, p.x + (ax / l) * 420)), z: Math.max(-430, Math.min(430, p.z + (az / l) * 420)) };
        route = plan(car, goal);
        replan = 480;
      }
    }
    const last = route[route.length - 1];
    if (!opts.flee && Math.hypot(last.x - p.x, last.z - p.z) < arrive && Math.abs(car.forward) < 1.2) return report(true);
    // drop waypoints reached, like a traffic driver does
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    while (route.length > 1) {
      const w = route[0];
      const d = Math.hypot(w.x - p.x, w.z - p.z);
      const behind = (w.x - p.x) * fx + (w.z - p.z) * fz < 0;
      if (d < 3.5 || (behind && d < 9)) route.shift();
      else break;
    }
    if (opts.flee && route.length <= 2) replan = 0;
    const speed = car.forward;
    const look = 5 + Math.abs(speed) * 0.45;
    const aim = traffic.pursuitPoint(car, route, look);
    const wantSteer = traffic.steerTowards(car, aim.x, aim.z, look);
    // speed: cruise, slow into turns, red lights, cars and people ahead, the goal
    let want = opts.top ?? 17;
    const stopIdx = route.findIndex((w) => w.stop);
    const turning = route.slice(0, 6).some((w) => w.turn);
    if (turning) want = Math.min(want, 7.5);
    if (stopIdx >= 0 && !opts.flee) {
      const st = route[stopIdx];
      const ds = Math.hypot(st.x - p.x, st.z - p.z);
      if (ds < 30 && road.signalState(st.k, st.m, st.axis, g.state.time) !== 'green') want = Math.min(want, Math.max(0, ds - 4) * 0.6);
      if (route[stopIdx + 1]?.turn && ds < 40) want = Math.min(want, 7 + ds * 0.2);
    }
    if (last.last && route.length <= 3) want = Math.min(want, 2.5 + Math.hypot(last.x - p.x, last.z - p.z) * 0.3);
    const blockedBy = (x, z, half) => {
      const ox = x - p.x;
      const oz = z - p.z;
      const fwd = ox * fx + oz * fz;
      return fwd > 1.5 && fwd < 20 && Math.abs(ox * -fz + oz * fx) < half ? fwd : null;
    };
    for (const other of sim.fleet.cars) {
      if (other === car || Math.abs(other.x - p.x) > 22 || Math.abs(other.z - p.z) > 22) continue;
      const f = blockedBy(other.x, other.z, 2.4);
      if (f !== null && !opts.flee) want = Math.min(want, Math.max(0, (f - 6.5) * 0.7));
    }
    for (const ped of sim.crowd.peds) {
      if (ped.mode === 'gone' || Math.abs(ped.x - p.x) > 22 || Math.abs(ped.z - p.z) > 22) continue;
      const f = blockedBy(ped.x, ped.z, 1.9);
      if (f !== null) want = Math.min(want, Math.max(0, (f - 5) * 0.6));
    }
    const s = {};
    if (reverse > 0) {
      reverse--;
      s.back = 1;
      s[wantSteer > 0 ? 'left' : 'right'] = 1;
      if (reverse === 0 && !opts.path) route = plan(car, goal); // backed out: think again from here
    } else {
      if (speed < want - 0.8) s.forward = 1;
      else if (speed > want + 1.5) s.back = 1;
      // the keys ease the wheel in and out, so tapping them holds a partial lock, like a player
      const err = wantSteer - car.controls.steer;
      if (err > 0.06 || (wantSteer > 0.3 && err > -0.06)) s.right = 1;
      else if (err < -0.06 || (wantSteer < -0.3 && err < 0.06)) s.left = 1;
      stuck = want > 2 && Math.abs(speed) < 0.8 ? stuck + 1 : 0;
      if (stuck > 90) { reverse = 60; stuck = 0; }
    }
    g.input.script = s;
    g.tick();
  }
  return report(false);
}

// Defines both in the page as window.__pilot, with the game's road and traffic modules.
export const AUTOPILOT_SOURCE = `(async () => {
  const road = await import('./src/world/road-network.js');
  const traffic = await import('./src/ai/traffic.js');
  window.__pilot = { mods: { road, traffic }, walkTo: ${walkTo.toString()}, driveTo: ${driveTo.toString()} };
  return true; })()`;
