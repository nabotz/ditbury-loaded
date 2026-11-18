// P4 check: stand at the red Vortex GT's door, get in with F, drive hard down the block, take
// corners, handbrake-turn, hit whatever is ahead, reverse, get out. Logs km/h and position.
export const query = '?test&seed=1';
export async function run(t) {
  const st = () => t.eval(`(() => { const p = __ditbury.state.player; const c = p.car; return { mode: p.mode, x: +p.x.toFixed(1), z: +p.z.toFixed(1), kmh: c ? Math.round(c.forward * 3.6) : 0, heading: +p.heading.toFixed(2), health: c ? Math.round(c.health) : null, inWall: !!__ditbury.world.collision.resolveCircle(p.x, p.z, 0.2) }; })()`);
  await t.eval(`(() => { const g = __ditbury; const car = g.fleet.cars.find((c) => c.type === 'sports' && c.paint === '#ff3b30'); g.state.player.x = car.x + 1; g.state.player.z = car.z - 2.6; return true; })()`);
  await t.hold({ 'tap:enterExit': 1 }, 45);
  t.log('after F', await st());
  await t.hold({ forward: 1 }, 240);
  t.log('4 s full throttle east', await st());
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
  t.log('reverse 2 s', await st());
  await t.hold({ 'tap:enterExit': 1 }, 30);
  t.log('exit', await st());
  await t.shot('p4-exit.jpg');
}
