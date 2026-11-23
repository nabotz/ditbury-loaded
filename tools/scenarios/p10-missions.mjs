// P10 check: both jobs played start to finish with the test driver's keys. FINAL SHIFT: the
// Velora, the pick-up at Plaza Tamarind, HYPERFLOP Tower, the push notification, Charles's call,
// the yard. COLD START: the ring in the yard, Palm Heights, stealing the Vortex GT (two stars),
// a first try that ends BOOKED (MISSION FAILED, E retries), then losing the heat for real and
// delivering the car to the garage.
//   node tools/playtest.mjs tools/scenarios/p10-missions.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

export const query = `?test&seed=${process.env.SEED ?? 1}`;

const STATUS = `(() => { const g = __ditbury; const s = g.state; const st = s.story; const p = s.player;
  return { phase: s.phase, job: st.active ? st.active.id + '#' + st.active.stage : null, done: st.done.join(','), retry: !!st.retry,
    card: st.card ? st.card.kind + ':' + st.card.title + ':' + st.card.lines.join('/') : null,
    objective: document.querySelector('.obj-title').textContent + ' | ' + document.querySelector('.obj-text').textContent,
    sub: document.querySelector('#hud-subtitle').textContent, money: s.money, stars: s.wanted.stars, mode: p.mode,
    pos: [Math.round(p.x), Math.round(p.z)], texts: s.phone.texts.map((x) => x.from).join(',') }; })()`;

const pilot = (call) => `(() => { const g = __ditbury; return __pilot.${call.replace('driveTo(g, ', 'driveTo(g, __pilot.mods, ')}; })()`;
const vars = (expr) => `(() => { const v = __ditbury.state.story.active.vars; return ${expr}; })()`;
const toDoor = `(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = g.state.story.active.vars.car; const d = m.doorPoint(car); return __pilot.walkTo(g, d, 0.8, 4000); })()`;

export async function run(t) {
  const st = () => t.eval(STATUS);
  await t.eval(AUTOPILOT_SOURCE);
  await t.hold({}, 30);
  t.log('FINAL SHIFT started', await st());

  t.log('walk to the Velora', await t.eval(toDoor));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  t.log('in the Velora', await st());
  const plaza = await t.eval(`(async () => { const r = await import('./src/world/road-network.js'); return { x: r.blockCentre(2), z: r.roadCoord(2) - 3.5 }; })()`);
  t.log('drive to Plaza Tamarind', await t.eval(pilot(`driveTo(g, ${JSON.stringify(plaza)}, 5, 6000)`)));
  await t.hold({}, 30);
  t.log('passenger aboard', await st());
  await t.shot('p10-passenger.jpg');
  const tower = await t.eval(`(async () => { const r = await import('./src/world/road-network.js'); return { x: r.blockCentre(5), z: r.roadCoord(5) - 3.5 }; })()`);
  t.log('drive to HYPERFLOP Tower', await t.eval(pilot(`driveTo(g, ${JSON.stringify(tower)}, 6, 8000)`)));
  await t.hold({}, 60);
  t.log('dropped off', await st());
  await t.shot('p10-retired.jpg');
  await t.hold({}, 300);
  t.log('Charles calls', await st());
  await t.hold({}, 200);
  await t.shot('p10-call.jpg');
  const gate = await t.eval(`(() => { const g = __ditbury.world.city.landmarks.towYard.gate; return { x: g.x, z: g.z - 8 }; })()`);
  t.log('drive to the yard', await t.eval(pilot(`driveTo(g, ${JSON.stringify(gate)}, 6, 9000)`)));
  await t.hold({}, 20);
  t.log('FINAL SHIFT done?', await st());
  await t.shot('p10-final-shift-passed.jpg');

  // COLD START: out of the car, into the '!' in the yard
  await t.hold({ 'tap:enterExit': 1 }, 40);
  const ring = await t.eval(`(() => { const g = __ditbury.world.city.landmarks.towYard.gate; return { x: g.x + 5, z: g.z + 7 }; })()`);
  t.log('walk into the ring', await t.eval(pilot(`walkTo(g, ${JSON.stringify(ring)}, 1.5, 3000)`)));
  await t.hold({}, 30);
  t.log('COLD START started', await st());
  await t.shot('p10-cold-start.jpg');
  // back into the Velora, up to Palm Heights
  t.log('back to the Velora', await t.eval(`(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = g.sim.fleet.cars.find((c) => c.paint === '#13c6c6'); return __pilot.walkTo(g, m.doorPoint(car), 0.8, 3000); })()`));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  const vortex = await t.eval(vars('({ x: v.car.x, z: v.car.z })'));
  t.log('Vortex GT at', vortex, 'drive there', await t.eval(pilot(`driveTo(g, ${JSON.stringify(vortex)}, 34, 12000)`)));
  await t.hold({ 'tap:enterExit': 1 }, 40);
  t.log('on foot by the villa', await st());
  t.log('walk to the Vortex GT', await t.eval(toDoor));
  await t.hold({ 'tap:enterExit': 1 }, 60);
  t.log('stolen', await st());
  await t.shot('p10-stolen.jpg');

  // first try: get out and wait for the DPD with fists up: BOOKED, the job fails
  await t.hold({ 'tap:enterExit': 1 }, 20);
  let booked = false;
  for (let k = 0; k < 20; k++) {
    await t.hold({}, 120);
    const s = await st();
    if (s.phase === 'result') { booked = true; t.log('BOOKED', s); break; }
  }
  t.check('job fail: BOOKED mid-job fails COLD START with a retry card', booked);
  await t.hold({}, 310);
  t.log('after the card', await st());
  await t.shot('p10-mission-failed.jpg');
  await t.hold({ 'tap:interact': 1 }, 20);
  t.log('E pressed: retry', await st());

  // second try, done properly
  t.log('to the Velora again', await t.eval(`(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = g.sim.fleet.cars.find((c) => c.paint === '#13c6c6') ?? g.sim.fleet.nearest(g.state.player.x, g.state.player.z, 200, (c) => !c.driver); return __pilot.walkTo(g, m.doorPoint(car), 0.8, 4000); })()`));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  // the retry starts inside the yard: out through the gate before planning a route
  const out = await t.eval(`(() => { const y = __ditbury.world.city.landmarks.towYard; return [{ x: y.gate.x, z: y.gate.z + 4 }, { x: y.gate.x, z: y.gate.z - 6 }]; })()`);
  t.log('out of the yard', await t.eval(pilot(`driveTo(g, null, 4, 2000, { path: ${JSON.stringify(out)}, top: 6 })`)));
  const vortex2 = await t.eval(vars('({ x: v.car.x, z: v.car.z })'));
  t.log('drive to the Vortex GT', await t.eval(pilot(`driveTo(g, ${JSON.stringify(vortex2)}, 34, 12000)`)));
  await t.hold({ 'tap:enterExit': 1 }, 40);
  t.log('walk to the Vortex GT', await t.eval(toDoor));
  await t.hold({ 'tap:enterExit': 1 }, 60);
  t.log('stolen again', await st());
  t.log('lose the heat', await t.eval(pilot(`driveTo(g, null, 0, 9000, { flee: true })`)));
  t.log('heat lost?', await st());
  t.log('to the yard gate', await t.eval(pilot(`driveTo(g, ${JSON.stringify(gate)}, 6, 20000, { evade: true })`)));
  // through the gate, round the parked tow truck, up to the garage door
  const inside = await t.eval(`(() => { const y = __ditbury.world.city.landmarks.towYard; return [{ x: y.gate.x, z: y.gate.z - 4 }, { x: y.gate.x, z: y.gate.z + 8 }, { x: y.gate.x - 3, z: y.gate.z + 31 }, { x: y.garage.x, z: y.garage.z - 2 }]; })()`);
  t.log('into the garage', await t.eval(pilot(`driveTo(g, null, 4, 3000, { path: ${JSON.stringify(inside)}, top: 6 })`)));
  await t.hold({}, 30);
  const end = await st();
  t.log('COLD START done?', end);
  await t.shot('p10-cold-start-passed.jpg');
  await t.eval('__ditbury.pauseGame(), true');
  t.log('pause rows', await t.eval(`[...document.querySelectorAll('.pause-record td')].map((d) => d.textContent).join(' | ')`));
  t.check('JOB 1/8 FINAL SHIFT passed', end.done.includes('final-shift'), end.done);
  t.check('JOB 2/8 COLD START passed on the retry (E)', end.done.includes('cold-start'), end.done);
}
