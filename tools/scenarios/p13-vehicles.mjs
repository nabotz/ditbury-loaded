// P13 check, two wheels and the water: Andrei takes a parked Zipline 600 off its stand on the
// boardwalk and rides it down the beach boulevard (leaning through a lane change), then walks out
// along the Sunpier pier, steps down into a moored speedboat, runs it out across the bay to
// Preston's yacht GOLDEN PARACHUTE at the marina, finds he cannot get out at sea, and brings it
// back alongside the pier to step off.
//   node tools/playtest.mjs tools/scenarios/p13-vehicles.mjs
export const query = '?test&seed=1';

const STATUS = `(() => { const g = __ditbury; const p = g.state.player; const c = p.car;
  return { mode: p.mode, at: [Math.round(p.x), Math.round(p.y * 10) / 10, Math.round(p.z)], car: c ? c.spec.name : null,
    kmh: c ? Math.round(Math.abs(c.forward) * 3.6) : 0, lean: c && c.spec.bike ? +(-c.yawRate * c.forward * 0.05).toFixed(2) : null,
    health: c ? Math.round(c.health) : null, feed: [...document.querySelectorAll('.feed-card b')].map((b) => b.textContent).slice(0, 3) }; })()`;

// Steers the vehicle Andrei is in towards (tx, tz) with the keys, for `steps` steps.
const STEER_TO = (tx, tz, steps, throttle = 1) => `(() => { const g = __ditbury; const p = g.state.player;
  for (let i = 0; i < ${steps}; i++) { const c = p.car; if (!c) break;
    const want = Math.atan2(${tx} - c.x, ${tz} - c.z); let d = want - c.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.hypot(${tx} - c.x, ${tz} - c.z) < 6) { g.input.script = { back: Math.abs(c.forward) > 1 ? 1 : 0 }; g.steps(1, false); continue; }
    g.input.script = { forward: ${throttle}, left: d > 0.06, right: d < -0.06 }; g.cam.yaw = c.heading; g.steps(1, false); }
  g.input.script = null; g.render(); return true; })()`;

// Sprints Andrei towards (tx, tz) on foot, stopping within 0.8 m or after `steps` steps.
const WALK_TO = (tx, tz, steps) => `(() => { const g = __ditbury; const p = g.state.player;
  for (let i = 0; i < ${steps} && Math.hypot(${tx} - p.x, ${tz} - p.z) > 0.8; i++) { g.cam.yaw = Math.atan2(${tx} - p.x, ${tz} - p.z); g.input.script = { forward: 1, sprint: 1 }; g.steps(1, false); }
  g.input.script = null; g.render(); return true; })()`;

export async function run(t) {
  const st = () => t.eval(STATUS);
  // the bike on its stand by the boardwalk at x = 252
  const bike = await t.eval(`(() => { const b = __ditbury.sim.fleet.cars.find((c) => c.spec.bike && !c.driver && Math.abs(c.x - 252) < 2); return { x: b.x, z: b.z }; })()`);
  await t.eval(`(() => { const p = __ditbury.state.player; p.x = ${bike.x} - 3; p.z = ${bike.z} - 2; return true; })()`);
  await t.hold({}, 10);
  await t.hold({ 'tap:enterExit': 1 }, 50);
  const onBike = await st();
  t.log('on the bike', onBike);
  t.check('motorbike: F takes the Zipline 600 off its stand', onBike.mode === 'car' && /Zipline/.test(onBike.car ?? ''), onBike);
  await t.eval(STEER_TO(140, 478.25, 200));
  const riding = await st();
  t.log('riding west', riding);
  t.check('motorbike: it rides down the boulevard', riding.kmh > 30 && riding.at[0] < onBike.at[0] - 40, riding);
  await t.eval(STEER_TO(110, 474.75, 50));
  t.log('lane change', await st());
  await t.shot('p13-bike.jpg');
  await t.eval(STEER_TO(60, 474.75, 160));
  await t.hold({ back: 1 }, 90);
  await t.hold({ 'tap:enterExit': 1 }, 20);
  t.log('off the bike', await st());
  // out along the pier to the speedboats moored on its east side
  await t.eval(`(() => { const p = __ditbury.state.player; p.x = 300; p.z = 520; return true; })()`);
  await t.eval(WALK_TO(300, 590, 900));
  await t.eval(WALK_TO(306, 596, 200));
  t.log('on the pier by the boats', await st());
  await t.hold({ 'tap:enterExit': 1 }, 50);
  const inBoat = await st();
  t.log('in the boat', inBoat);
  t.check('speedboat: F steps down into a moored Riptide 24', inBoat.mode === 'car' && /Riptide/.test(inBoat.car ?? ''), inBoat);
  await t.eval(STEER_TO(330, 680, 300));
  await t.eval(STEER_TO(420, 700, 400));
  const bay = await st();
  t.log('out on the bay', bay);
  t.check('speedboat: it runs out across the bay', bay.at[2] > 660, bay);
  await t.shot('p13-boat.jpg');
  await t.hold({ 'tap:enterExit': 1 }, 10);
  const atSea = await st();
  t.log('tried to get out at sea', atSea);
  t.check('speedboat: Andrei cannot step out at sea', atSea.mode === 'car', atSea);
  await t.eval(STEER_TO(470, 695, 200, 0.6));
  t.log('by GOLDEN PARACHUTE', await st());
  await t.shot('p13-yacht.jpg');
  // back to the pier and off onto its deck
  await t.eval(STEER_TO(330, 660, 500));
  await t.eval(STEER_TO(310.5, 620, 400, 0.5));
  await t.hold({ back: 1 }, 60);
  t.log('alongside the pier', await st());
  await t.hold({ 'tap:enterExit': 1 }, 20);
  const off = await st();
  t.log('stepped off', off);
  t.check('speedboat: brought alongside the pier, Andrei steps off', off.mode === 'foot', off);
}
