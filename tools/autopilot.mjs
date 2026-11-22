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
//       drives away from the DPD and returns once the stars are gone; opts.evade does that only
//       while there are stars, then carries on to the goal; opts.path drives straight through a
//       few points (inside a yard); opts.top caps the speed.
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
  // the crossing ahead on the street the car is on, and the way it will drive along it: its own
  // way when it points along the street, towards the goal when it is pulling out across it
  const startOf = (car, goal) => {
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const street = segmentOf(car).ab.axis;
    const along = street === 'x' ? fx : fz;
    const toGoal = street === 'x' ? goal.x - car.x : goal.z - car.z;
    const sign = Math.abs(along) > 0.5 ? Math.sign(along) : Math.sign(toGoal) || 1;
    const dir = street === 'x' ? dirOf(sign, 0) : dirOf(0, sign);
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
    const s = startOf(car, goal);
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
  let straightBack = false;
  let blocked = 0;
  let overtake = 0;
  let replan = 0;
  let steps = 0;
  const trace = opts.trace ? [] : null;
  const report = (arrived) => {
    g.input.script = null;
    return { arrived, steps, at: [Math.round(p.x), Math.round(p.z)], stars: g.state.wanted.stars, health: p.car ? Math.round(p.car.health) : null, phase: g.state.phase, trace };
  };
  let fleeing = false;
  for (; steps < maxSteps; steps++) {
    if (g.state.phase !== 'play' || p.mode !== 'car') return report(false);
    const car = p.car;
    // opts.evade: on the way somewhere, any star means run first, then pick the route up again
    const wasFleeing = fleeing;
    fleeing = opts.flee || (opts.evade && g.state.wanted.stars > 0);
    if (wasFleeing && !fleeing) { goal = target; route = plan(car, goal); }
    if (!wasFleeing && fleeing) replan = 0;
    if (fleeing) {
      if (opts.flee && g.state.wanted.stars === 0) return report(true);
      if (--replan <= 0) {
        let near = null;
        let nd = 1e9;
        for (const u of sim.police.units) { const d = Math.hypot(u.x - p.x, u.z - p.z); if (d < nd) { nd = d; near = u; } }
        // run down a long straight street away from the nearest cruiser: corners are where a
        // chase is lost, straights are where it is won
        // score the four compass directions: room to run, away from the cruiser, and not a
        // U-turn from the way the car is already going
        const hx = Math.sin(car.heading);
        const hz = Math.cos(car.heading);
        const edge = 430;
        let pick = [1, 0];
        let bestScore = -Infinity;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const room = dx ? (dx > 0 ? edge - p.x : p.x + edge) : (dz > 0 ? edge - p.z : p.z + edge);
          const away = near ? (dx * (p.x - near.x) + dz * (p.z - near.z)) / Math.max(1, nd) : 0;
          const score = room + away * 150 + (dx * hx + dz * hz) * 160;
          if (score > bestScore) { bestScore = score; pick = [dx, dz]; }
        }
        goal = { x: pick[0] ? pick[0] * edge : p.x, z: pick[1] ? pick[1] * edge : p.z };
        route = plan(car, goal);
        replan = 480;
      }
    }
    const last = route[route.length - 1];
    if (!fleeing && Math.hypot(last.x - p.x, last.z - p.z) < arrive && Math.abs(car.forward) < 1.2) return report(true);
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
    if (fleeing && route.length <= 2) replan = 0;
    const speed = car.forward;
    const look = 5 + Math.abs(speed) * 0.45;
    const aim = traffic.pursuitPoint(car, route, look);
    const pass = overtake > 0 ? 3.6 : 0; // overtaking: aim one lane to the right
    const wantSteer = traffic.steerTowards(car, aim.x - fz * pass, aim.z + fx * pass, look);
    // speed: cruise, slow into turns, red lights, cars and people ahead, the goal
    let want = fleeing ? (opts.fleeTop ?? Math.max(34, opts.top ?? 0)) : (opts.top ?? 17);
    const stopIdx = route.findIndex((w) => w.stop);
    const turning = route.slice(0, 6).some((w) => w.turn && Math.hypot(w.x - p.x, w.z - p.z) < 30);
    if (turning) want = Math.min(want, 7.5);
    if (stopIdx >= 0 && !fleeing) {
      const st = route[stopIdx];
      const ds = Math.hypot(st.x - p.x, st.z - p.z);
      if (ds < 30 && road.signalState(st.k, st.m, st.axis, g.state.time) !== 'green') want = Math.min(want, Math.max(0, ds - 4) * 0.6);
      if (route[stopIdx + 1]?.turn && ds < 40) want = Math.min(want, 7 + ds * 0.2);
    }
    const toLast = Math.hypot(last.x - p.x, last.z - p.z);
    if (last.last && route.length <= 3) want = Math.min(want, 2.5 + toLast * 0.3);
    const stopNow = !fleeing && last.last && toLast < arrive; // inside the goal: brake, do not circle back
    const blockedBy = (x, z, half) => {
      const ox = x - p.x;
      const oz = z - p.z;
      const fwd = ox * fx + oz * fz;
      return fwd > 1.5 && fwd < (fleeing ? 38 : 20) && Math.abs(ox * -fz + oz * fx) < half ? fwd : null;
    };
    const scan = fleeing ? 40 : 22;
    let stalledAhead = false;
    for (const other of sim.fleet.cars) {
      if (other === car || overtake > 0 || Math.abs(other.x - p.x) > scan || Math.abs(other.z - p.z) > scan) continue;
      const f = blockedBy(other.x, other.z, 2.4);
      if (f === null || other.driver === 'police') continue;
      want = Math.min(want, Math.max(0, (f - (fleeing ? 5 : 6.5)) * (fleeing ? 1.1 : 0.7)));
      if (f < 12 && Math.hypot(other.vx, other.vz) < 0.5) stalledAhead = true;
    }
    // stuck behind a car that is not going anywhere (abandoned, wrecked): go round it
    blocked = stalledAhead && Math.abs(speed) < 0.5 ? blocked + 1 : 0;
    if (blocked > 240) { overtake = 150; blocked = 0; }
    if (overtake > 0) overtake--;
    for (const ped of sim.crowd.peds) {
      if (ped.mode === 'gone' || Math.abs(ped.x - p.x) > 22 || Math.abs(ped.z - p.z) > 22) continue;
      const f = blockedBy(ped.x, ped.z, 1.9);
      if (f !== null) want = Math.min(want, Math.max(0, (f - 5) * 0.6));
    }
    // off the street (on a kerb, nose in a hedge) with the road behind: back straight out first
    if (!opts.path && reverse === 0 && !road.onRoad(p.x, p.z)) {
      const kx = Math.round(cell(p.x));
      const km = Math.round(cell(p.z));
      const rx = road.nodePos(kx, 0).x;
      const rz = road.nodePos(0, km).z;
      const pt = Math.abs(p.x - rx) < Math.abs(p.z - rz) ? { x: rx, z: p.z } : { x: p.x, z: rz };
      if ((pt.x - p.x) * fx + (pt.z - p.z) * fz < 0) { reverse = 110; straightBack = true; }
    }
    const s = {};
    if (reverse > 0) {
      reverse--;
      s.back = 1;
      if (!straightBack) s[wantSteer > 0 ? 'left' : 'right'] = 1;
      if (straightBack && road.onRoad(p.x, p.z) && reverse > 30) reverse = 30; // on the tarmac: a little more, then stop
      if (reverse === 0) {
        straightBack = false;
        if (!opts.path) route = plan(car, goal); // backed out: think again from here
      }
    } else if (stopNow) {
      if (speed > 0.3) s.back = 1;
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
    if (trace && steps % opts.trace === 0) {
      const w = route[0];
      const wl = g.state.wanted;
      const cops = sim.police.units.map((u) => `${Math.round(u.ai.dist ?? 0)}${u.ai.los ? 'L' : ''}`).join('/');
      trace.push(`${steps}: at ${p.x.toFixed(1)},${p.z.toFixed(1)} v${speed.toFixed(1)} want${want.toFixed(1)} hp${Math.round(car.health)} wp ${w.x.toFixed(0)},${w.z.toFixed(0)}${w.turn ? ' turn' : ''}${w.last ? ' last' : ''} left${route.length}${reverse ? ' REV' : ''} | ★${wl.stars}${wl.seen ? ' seen' : ''} unseen${wl.unseen.toFixed(1)} evade${wl.evade.toFixed(1)}${wl.search ? ' zone' + Math.round(Math.hypot(p.x - wl.search.x, p.z - wl.search.z)) + '/' + Math.round(wl.search.r) : ''} cops ${cops}${wl.charges.length ? ' charges: ' + wl.charges.join(' / ') : ''}`);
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
