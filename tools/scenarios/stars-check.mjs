// How easily do stars come? Andrei takes a parked car outside his flat (a theft, so its plates go
// hot after the grace period) and drives four ordinary legs across the city at traffic pace,
// never fleeing. Every star and its charge is logged, plus the traffic jams seen on the way.
//   node tools/playtest.mjs tools/scenarios/stars-check.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

export const query = `?test&seed=${process.env.SEED ?? 1}`;

export async function run(t) {
  await t.eval(AUTOPILOT_SOURCE);
  await t.eval(`(async () => { const r = await import('./src/missions/mission-runner.js'); const g = __ditbury; r.endStory(g.sim); g.state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car']; return true; })()`);
  // set-up: someone's hatchback parked on the kerb by the flat; Andrei walks up and takes it
  await t.eval(`(() => { const g = __ditbury; const h = g.world.city.landmarks.safehouse; g.sim.fleet.spawn('hatch', h.x + 9, h.z - 0.8, Math.PI / 2, '#54a0ff'); return true; })()`);
  await t.eval(`(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = g.sim.fleet.nearest(g.state.player.x, g.state.player.z, 15, (c) => c.paint === '#54a0ff'); return __pilot.walkTo(g, m.doorPoint(car), 0.8, 800); })()`);
  await t.hold({ 'tap:enterExit': 1 }, 50);
  const legs = [
    ['Downtown', { x: 48, z: -3.5 }],
    ['Sunpier', { x: 240, z: 380 }],
    ['Palm Heights', { x: 336, z: -290 }],
    ['Harborside', { x: -240, z: 386 }],
  ];
  for (const [name, goal] of legs) {
    const r = await t.eval(`(() => { const g = __ditbury; return __pilot.driveTo(g, __pilot.mods, ${JSON.stringify(goal)}, 8, 9000, { trace: 300 }); })()`);
    t.log(name, JSON.stringify({ ...r, trace: undefined }));
    for (const line of r.trace) if (/★[1-5]/.test(line)) t.log('   ', line);
  }
  t.log('stats', await t.eval(`JSON.stringify(__ditbury.state.stats)`));
}
