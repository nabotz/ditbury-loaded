// Test-driver check: two stars in a Velora on a Downtown avenue, then flee, with a trace of
// speed, health, the wanted state and every cruiser's distance (L = it has line of sight).
//   node tools/playtest.mjs tools/scenarios/flee-check.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

export const query = '?test&seed=1';

export async function run(t) {
  await t.eval(AUTOPILOT_SOURCE);
  await t.eval(`(async () => { const r = await import('./src/missions/mission-runner.js'); const g = __ditbury; r.endStory(g.sim); g.state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car']; return true; })()`);
  // set-up: a parked Velora at the kerb by Precinct 4, Andrei walks to it and gets in
  await t.eval(`(() => { const g = __ditbury; const pr = g.world.city.landmarks.precinct; g.sim.fleet.spawn('sedan', pr.x + 6, pr.z + 5.5, Math.PI / 2, '#a6e22e'); const p = g.state.player; p.x = pr.x + 6; p.z = pr.z + 2.5; return true; })()`);
  await t.eval(`(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = g.sim.fleet.nearest(g.state.player.x, g.state.player.z, 10, (c) => c.paint === '#a6e22e'); return __pilot.walkTo(g, m.doorPoint(car), 0.8, 600); })()`);
  await t.hold({ 'tap:enterExit': 1 }, 50);
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 2, 'Impound theft at Precinct 4', g.state.player.x, g.state.player.z); return true; })()`);
  const r = await t.eval(`(() => { const g = __ditbury; return __pilot.driveTo(g, __pilot.mods, null, 0, 9000, { flee: true, trace: 120 }); })()`);
  t.log(JSON.stringify({ ...r, trace: undefined }));
  for (const line of r.trace) t.log('  ', line);
}
