// P4 check on city streets: the blue Pendant outside Andrei's flat, east along the block, a right
// turn at the crossing, a handbrake slide, then flat out down the avenue.
export const query = '?test&seed=1';
export async function run(t) {
  const st = () => t.eval(`(() => { const p = __ditbury.state.player; const c = p.car; return { mode: p.mode, x: +p.x.toFixed(1), z: +p.z.toFixed(1), kmh: c ? Math.round(c.forward * 3.6) : 0, slide: c ? +c.lateral.toFixed(1) : 0, heading: +p.heading.toFixed(2), health: c ? Math.round(c.health) : null }; })()`);
  await t.eval(`(() => { const g = __ditbury; const home = g.world.city.landmarks.safehouse; const car = g.fleet.nearest(home.x, home.z, 30, (c) => c.type === 'sports'); g.state.player.x = car.x + 0.3; g.state.player.z = car.z - 2.6; return true; })()`);
  await t.hold({ 'tap:enterExit': 1 }, 40);
  t.log('in', await st());
  await t.hold({ forward: 1 }, 100);
  t.log('1.7 s east', await st());
  await t.shot('p4b-accel.jpg');
  await t.hold({ back: 1 }, 30);
  await t.hold({ forward: 1, right: 1 }, 50);
  t.log('right turn', await st());
  await t.hold({ forward: 1 }, 200);
  t.log('down the avenue', await st());
  await t.shot('p4b-avenue.jpg');
  await t.hold({ forward: 1, left: 1, handbrake: 1 }, 40);
  t.log('handbrake', await st());
  await t.shot('p4b-slide.jpg');
}
