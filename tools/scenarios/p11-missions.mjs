// P11 check: PAINT JOB and GHOST CAR played with the test driver's keys, from Charles's yard.
// PAINT JOB: the yard's tow truck to Precinct 4, the lime Velora out of the impound gate (two
// stars), shake the DPD, SprayDay respray, deliver. GHOST CAR: to HYPERFLOP Tower, stand in the
// Ghost's lane until it stops, take it (three stars, DitburyOS drones), lose them, deliver.
//   P11_PART=paint|ghost|both node tools/playtest.mjs tools/scenarios/p11-missions.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

export const query = `?test&seed=${process.env.SEED ?? 1}`;
const PART = process.env.P11_PART ?? 'both';

const STATUS = `(() => { const g = __ditbury; const s = g.state; const st = s.story; const p = s.player;
  return { phase: s.phase, job: st.active ? st.active.id + '#' + st.active.stage : null, done: st.done.join(','),
    card: st.card ? st.card.kind + ':' + st.card.title + ':' + st.card.lines.join('/') : null,
    objective: document.querySelector('.obj-title').textContent + ' | ' + document.querySelector('.obj-text').textContent,
    sub: document.querySelector('#hud-subtitle').textContent, money: Math.round(s.money), stars: s.wanted.stars, seen: s.wanted.seen,
    drones: g.sim.drones.list.length, mode: p.mode, car: p.car ? p.car.spec.name + ' ' + Math.round(p.car.health) + '% ' + p.car.paint + (p.car.hot ? ' HOT' : '') : null,
    pos: [Math.round(p.x), Math.round(p.z)], vehicle: document.querySelector('.veh-name').textContent }; })()`;

const pilot = (call) => `(() => { const g = __ditbury; return __pilot.${call.replace('driveTo(g, ', 'driveTo(g, __pilot.mods, ')}; })()`;
const doorOf = (expr) => `(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = ${expr}; return __pilot.walkTo(g, m.doorPoint(car), 0.8, 4000); })()`;
const yard = `__ditbury.world.city.landmarks.towYard`;

async function toYardRing(t, st) {
  // set-up only: Andrei is put on foot at the yard gate; the job itself is played from there
  await t.eval(`(() => { const g = __ditbury; const y = ${yard}; const p = g.state.player; if (p.mode === 'car') { p.car.driver = null; p.car = null; } Object.assign(p, { mode: 'foot', x: y.gate.x, z: y.gate.z - 3 }); return true; })()`);
  await t.hold({}, 10);
  const ring = await t.eval(`(() => { const y = ${yard}; return { x: y.gate.x + 5, z: y.gate.z + 7 }; })()`);
  t.log('walk into the ring', await t.eval(pilot(`walkTo(g, ${JSON.stringify(ring)}, 1.5, 3000)`)));
  await t.hold({}, 30);
  t.log('job started', await st());
}

async function intoYardTruck(t, st) {
  t.log('to the yard truck', await t.eval(doorOf(`g.sim.fleet.cars.filter((c) => c.type === 'truck' && !c.driver).sort((a, b) => Math.hypot(a.x - g.state.player.x, a.z - g.state.player.z) - Math.hypot(b.x - g.state.player.x, b.z - g.state.player.z))[0]`)));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  const out = await t.eval(`(() => { const y = ${yard}; return [{ x: y.gate.x, z: y.gate.z + 4 }, { x: y.gate.x, z: y.gate.z - 6 }]; })()`);
  t.log('out of the yard', await t.eval(pilot(`driveTo(g, null, 4, 2000, { path: ${JSON.stringify(out)}, top: 6 })`)), await st());
}

async function deliver(t, st, label) {
  const gate = await t.eval(`(() => { const y = ${yard}; return { x: y.gate.x, z: y.gate.z - 8 }; })()`);
  t.log('to the yard', await t.eval(pilot(`driveTo(g, ${JSON.stringify(gate)}, 6, 20000, { evade: true })`)));
  const inside = await t.eval(`(() => { const y = ${yard}; return [{ x: y.gate.x, z: y.gate.z - 4 }, { x: y.gate.x, z: y.gate.z + 8 }, { x: y.gate.x - 3, z: y.gate.z + 31 }, { x: y.garage.x, z: y.garage.z - 2 }]; })()`);
  t.log('into the garage', await t.eval(pilot(`driveTo(g, null, 4, 3000, { path: ${JSON.stringify(inside)}, top: 6 })`)));
  await t.hold({}, 40);
  t.log(`${label} done?`, await st());
}

async function paintJob(t, st) {
  await toYardRing(t, st);
  await t.shot('p11-paint-start.jpg');
  await intoYardTruck(t, st);
  const gate = await t.eval(`(() => { const pr = __ditbury.world.city.landmarks.precinct; return { x: pr.gate.x, z: pr.gate.z + 9 }; })()`);
  t.log('to Precinct 4', await t.eval(pilot(`driveTo(g, ${JSON.stringify(gate)}, 6, 12000)`)));
  await t.hold({ 'tap:enterExit': 1 }, 40);
  const lot = await t.eval(`(() => { const pr = __ditbury.world.city.landmarks.precinct; return [{ x: pr.gate.x, z: pr.gate.z + 1 }, { x: pr.gate.x, z: pr.gate.z - 6 }]; })()`);
  t.log('through the impound gate', await t.eval(pilot(`walkTo(g, ${JSON.stringify(lot[0])}, 1, 2000)`)), await t.eval(pilot(`walkTo(g, ${JSON.stringify(lot[1])}, 1, 2000)`)));
  t.log('to the lime Velora', await t.eval(doorOf('g.state.story.active.vars.car')));
  await t.hold({ 'tap:enterExit': 1 }, 60);
  t.log('Velora taken', await st());
  await t.shot('p11-impound.jpg');
  const outOfLot = await t.eval(`(() => { const pr = __ditbury.world.city.landmarks.precinct; return [{ x: pr.gate.x + 4, z: pr.gate.z - 18 }, { x: pr.gate.x, z: pr.gate.z - 8 }, { x: pr.gate.x, z: pr.gate.z + 2 }, { x: pr.gate.x, z: pr.gate.z + 10 }]; })()`);
  t.log('out of the lot', await t.eval(pilot(`driveTo(g, null, 4, 3000, { path: ${JSON.stringify(outOfLot)}, top: 8 })`)));
  t.log('shake the DPD', await t.eval(pilot(`driveTo(g, null, 0, 14000, { flee: true })`)), await st());
  // SprayDay: the forecourt is off the street, so the last few metres are a straight drive in
  const shop = await t.eval(`(() => { const p = __ditbury.state.player; const s = __ditbury.world.city.landmarks.sprayShops.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return { street: { x: s.x, z: s.z - 41 }, inside: [{ x: s.x, z: s.z - 34 }, { x: s.x, z: s.z - 20 }, { x: s.x, z: s.z }] }; })()`);
  t.log('to SprayDay', await t.eval(pilot(`driveTo(g, ${JSON.stringify(shop.street)}, 6, 12000)`)));
  t.log('onto the forecourt', await t.eval(pilot(`driveTo(g, null, 3, 2000, { path: ${JSON.stringify(shop.inside)}, top: 6 })`)));
  await t.hold({}, 220);
  t.log('resprayed?', await st(), await t.eval(`[...document.querySelectorAll('.feed-card b')].map((b) => b.textContent)`));
  await t.shot('p11-resprayed.jpg');
  const back = shop.inside.slice().reverse();
  back.push({ x: back[back.length - 1].x, z: back[back.length - 1].z - 8 });
  t.log('back to the street', await t.eval(pilot(`driveTo(g, null, 4, 2000, { path: ${JSON.stringify(back.slice(1))}, top: 6 })`)));
  await deliver(t, st, 'PAINT JOB');
  await t.shot('p11-paint-passed.jpg');
}

async function ghostCar(t, st) {
  await toYardRing(t, st);
  await intoYardTruck(t, st);
  const tower = await t.eval(`(() => { const v = __ditbury.state.story.active.vars.ghost; return { x: v.x, z: v.z }; })()`);
  t.log('to HYPERFLOP Tower', await t.eval(pilot(`driveTo(g, ${JSON.stringify(tower)}, 30, 12000)`)), await st());
  await t.hold({ 'tap:enterExit': 1 }, 40);
  // into the Ghost's lane, 20 m ahead of it, and wait for it to stop
  for (let k = 0; k < 12; k++) {
    // 22 m ahead along the route it is about to drive (straight off its nose misses at corners)
    const spot = await t.eval(`(() => { const v = __ditbury.state.story.active.vars.ghost; let left = 22; let x = v.x; let z = v.z;
      for (const w of v.ai.route) { const d = Math.hypot(w.x - x, w.z - z); if (d >= left) { x += (w.x - x) / d * left; z += (w.z - z) / d * left; break; } left -= d; x = w.x; z = w.z; }
      return { x, z, f: v.forward }; })()`);
    await t.eval(pilot(`walkTo(g, ${JSON.stringify(spot)}, 1, 300)`));
    // set-up: onto the spot 22 m ahead of the Ghost as it is now (a walk from the truck rarely
    // catches a car lapping the block; what is checked here is what the Ghost does next)
    await t.eval(`(() => { const g = __ditbury; const p = g.state.player; const v = g.state.story.active.vars.ghost; let left = 22; let x = v.x; let z = v.z;
      for (const w of v.ai.route) { const d = Math.hypot(w.x - x, w.z - z); if (d >= left) { x += (w.x - x) / d * left; z += (w.z - z) / d * left; break; } left -= d; x = w.x; z = w.z; }
      if (p.mode === 'foot') { p.x = x; p.z = z; } return true; })()`);
    await t.hold({}, 90);
    const s = await t.eval(`(() => { const st = __ditbury.state.story.active; return { stopped: !!st.vars.stopped, speed: st.vars.ghost.forward.toFixed(1), d: Math.hypot(st.vars.ghost.x - __ditbury.state.player.x, st.vars.ghost.z - __ditbury.state.player.z).toFixed(1) }; })()`);
    t.log('standing in its lane', s);
    if (s.stopped) break;
  }
  await t.shot('p11-ghost-stopped.jpg');
  t.log('to the Ghost door', await t.eval(doorOf('g.state.story.active.vars.ghost')));
  await t.hold({ 'tap:enterExit': 1 }, 60);
  t.log('Ghost taken', await st());
  for (let k = 0; k < 4; k++) {
    await t.eval(pilot(`driveTo(g, null, 0, 600, { flee: true, top: 30 })`));
    const s = await st();
    t.log(`fleeing ${k}`, s);
    if (k === 1) await t.shot('p11-ghost-chase.jpg');
    if (s.stars === 0 || s.phase !== 'play') break;
  }
  t.log('lose them', await t.eval(pilot(`driveTo(g, null, 0, 14000, { flee: true, top: 30 })`)), await st());
  await deliver(t, st, 'GHOST CAR');
  await t.shot('p11-ghost-passed.jpg');
}

export async function run(t) {
  const st = () => t.eval(STATUS);
  await t.eval(AUTOPILOT_SOURCE);
  // set-up only: the first two jobs count as done, and the money to pay for a respray
  await t.eval(`(async () => { const r = await import('./src/missions/mission-runner.js'); const g = __ditbury; r.endStory(g.sim); g.state.story.done = ['final-shift', 'cold-start']; g.state.money = 1650; return true; })()`);
  if (PART !== 'ghost') await paintJob(t, st);
  if (PART === 'ghost') await t.eval(`(() => { __ditbury.state.story.done.push('paint-job'); return true; })()`);
  if (PART !== 'paint') await ghostCar(t, st);
  const end = await st();
  await t.eval('__ditbury.pauseGame(), true');
  t.log('pause rows', await t.eval(`[...document.querySelectorAll('.pause-record td')].map((d) => d.textContent).join(' | ')`));
  if (PART !== 'ghost') t.check('JOB 3/8 PAINT JOB passed (impound, lose the DPD, respray)', end.done.includes('paint-job'), end.done);
  if (PART !== 'paint') t.check('JOB 4/8 GHOST CAR passed (hijack the prototype, lose the drones)', end.done.includes('ghost-car'), end.done);
}
