// Test-driver check: Final Shift's two drives (the flat to Plaza Tamarind, then on to HYPERFLOP
// Tower) with a trace of position, speed, health and the waypoint every second, to see where the
// driver leaves the road.
//   node tools/playtest.mjs tools/scenarios/drive-check.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

export const query = '?test&seed=1';

export async function run(t) {
  await t.eval(AUTOPILOT_SOURCE);
  await t.hold({}, 30);
  await t.eval(`(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; return __pilot.walkTo(g, m.doorPoint(g.state.story.active.vars.car), 0.8, 2000); })()`);
  await t.hold({ 'tap:enterExit': 1 }, 50);
  const legs = [
    ['plaza', `(async () => { const r = await import('./src/world/road-network.js'); return { x: r.blockCentre(2), z: r.roadCoord(2) - 3.5 }; })()`],
    ['tower', `(async () => { const r = await import('./src/world/road-network.js'); return { x: r.blockCentre(5), z: r.roadCoord(5) - 3.5 }; })()`],
  ];
  for (const [name, expr] of legs) {
    const goal = await t.eval(expr);
    const r = await t.eval(`(() => { const g = __ditbury; return __pilot.driveTo(g, __pilot.mods, ${JSON.stringify(goal)}, 6, 5000, { trace: 60 }); })()`);
    t.log(name, JSON.stringify({ ...r, trace: undefined }));
    for (const line of r.trace) t.log('  ', line);
    await t.hold({}, 60);
    t.log('stage', await t.eval('__ditbury.state.story.active ? __ditbury.state.story.active.stage : null'));
    await t.shot(`drive-${name}.jpg`);
  }
}
