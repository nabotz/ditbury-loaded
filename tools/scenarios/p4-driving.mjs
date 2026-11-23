// P4 check: stand at the red Vortex GT's door, get in with F, drive hard down the block, take
// corners, handbrake-turn, hit whatever is ahead, reverse, get out. Logs km/h and position.
export const query = '?test&seed=1';
export async function run(t) {
  const st = () => t.eval(`(() => { const p = __ditbury.state.player; const c = p.car; return { mode: p.mode, x: +p.x.toFixed(1), z: +p.z.toFixed(1), kmh: c ? Math.round(c.forward * 3.6) : 0, heading: +p.heading.toFixed(2), health: c ? Math.round(c.health) : null, inWall: !!__ditbury.world.collision.resolveCircle(p.x, p.z, 0.2) }; })()`);
  // a red Vortex GT parked at the kerb beside Andrei's door
  await t.eval(`(() => { const g = __ditbury; const p = g.state.player; const car = g.sim.fleet.spawn('sports', p.x + 4, p.z - 3.7, Math.PI / 2, '#ff3b30'); p.x = car.x + 0.3; p.z = car.z - 2.6; return true; })()`);
  await t.hold({ 'tap:enterExit': 1 }, 45);
  const inCar = await st();
  t.log('after F', inCar);
  t.check('driving: F gets into the parked car', inCar.mode === 'car', inCar);
  await t.hold({ forward: 1 }, 240);
  const fast = await st();
  t.log('4 s full throttle east', fast);
  t.check('driving: W accelerates past 60 km/h in 4 s', fast.kmh > 60, fast);
  await t.shot('p4-straight.jpg');
  await t.hold({ forward: 1, right: 1 }, 60);
  t.log('1 s turning right', await st());
  await t.hold({ forward: 1 }, 120);
  t.log('2 s more throttle', await st());
  await t.hold({ forward: 1, left: 1, handbrake: 1 }, 50);
  await t.shot('p4-handbrake.jpg');
  t.log('handbrake turn', await st());
  await t.hold({ forward: 1 }, 400);
  t.log('7 s throttle (wall?)', await st());
  await t.hold({ back: 1 }, 120);
  const rev = await st();
  t.log('reverse 2 s', rev);
  t.check('driving: S brakes and reverses', rev.kmh < 5, rev);
  t.check('driving: the car never ends up inside a building', !rev.inWall, rev);
  await t.hold({ back: 0 }, 60);
  await t.hold({ 'tap:enterExit': 1 }, 30);
  const out = await st();
  t.log('exit', out);
  t.check('driving: F gets out on foot', out.mode === 'foot', out);
  await t.shot('p4-exit.jpg');
}
