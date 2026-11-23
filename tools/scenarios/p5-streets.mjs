// P5 check: busy streets (traffic obeying lights, pedestrians on sidewalks), then a carjacking of
// whichever traffic car is waiting closest to Andrei.
export const query = '?test&seed=1';
export async function run(t) {
  const census = () => t.eval(`(() => { const g = __ditbury; const d = g.sim.traffic.drivers; const peds = g.sim.crowd.peds.filter((p) => p.mode !== 'gone');
    const near = d.filter((c) => Math.hypot(c.x - g.state.player.x, c.z - g.state.player.z) < 120);
    return { traffic: d.length, near: near.length, stopped: d.filter((c) => Math.abs(c.forward) < 0.5).length, stuck: d.filter((c) => c.ai.stuck > 5).length,
      avgKmh: Math.round(d.reduce((s, c) => s + Math.abs(c.forward), 0) / d.length * 3.6), peds: peds.length,
      pedModes: peds.reduce((m, p) => (m[p.mode] = (m[p.mode] || 0) + 1, m), {}), cars: g.sim.fleet.cars.length }; })()`);
  t.log('start', await census());
  await t.hold({}, 600);
  t.log('after 10 s', await census());
  await t.mouse(-220, 60);
  await t.shot('p5-street.jpg');
  await t.hold({}, 1200);
  const busy = await census();
  t.log('after 30 s', busy);
  t.check('streets: traffic drives (moving cars, few stuck)', busy.traffic > 10 && busy.avgKmh > 5 && busy.stuck <= Math.ceil(busy.traffic * 0.15), busy);
  t.check('streets: pedestrians walk the pavements', busy.peds > 10, { peds: busy.peds, modes: busy.pedModes });
  const jack = await t.eval(`(() => { const g = __ditbury; const p = g.state.player;
    const car = g.sim.traffic.drivers.filter((c) => Math.abs(c.forward) < 1 && !c.spec.robot).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!car) return null; const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    p.x = car.x + fz * 2.2; p.z = car.z - fx * 2.2; g.cam.yaw = car.heading + 1.2; return { type: car.spec.name, id: car.id }; })()`);
  t.log('target', jack);
  await t.hold({ 'tap:enterExit': 1 }, 20);
  await t.shot('p5-jack-pull.jpg');
  // just past half of the pull: the driver is out on the tarmac and Andrei is still in the door
  await t.hold({}, 12);
  const pull = await t.eval(`(() => { const g = __ditbury; const p = g.state.player; const car = p.enterCar;
    const out = car ? g.sim.crowd.peds.filter((q) => ['knocked', 'down'].includes(q.mode) && Math.hypot(q.x - car.x, q.z - car.z) < 5).length : 0;
    return { mode: p.mode, pulledOut: !!car?.pulledOut, out }; })()`);
  t.log('mid pull', pull);
  t.check('carjacking: the driver lands on the tarmac while Andrei still stands in the door', pull.mode === 'entering' && pull.pulledOut && pull.out >= 1, pull);
  await t.hold({}, 48);
  const jacked = await t.eval(`(() => { const g = __ditbury; const p = g.state.player; return { mode: p.mode, car: p.car && p.car.spec.name, stolen: g.state.stats.carsStolen, victims: g.sim.crowd.peds.filter((q) => ['knocked', 'down', 'getup', 'flee'].includes(q.mode)).length }; })()`);
  t.log('after jack', jacked);
  t.check('carjacking: F pulls the driver out and Andrei takes the car', jacked.mode === 'car' && jacked.stolen >= 1, jacked);
  await t.shot('p5-jacked.jpg');
  await t.hold({ forward: 1 }, 180);
  const off = await census();
  t.log('drive off', off);
  t.check('carjacking: the stolen car drives off', (await t.eval('Math.abs(__ditbury.state.player.car?.forward ?? 0) * 3.6')) > 20, off);
  await t.shot('p5-driveoff.jpg');
}
