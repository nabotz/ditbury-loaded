// P7 check: two stars in a stolen car. Police must dispatch, close in and chase; standing still on
// foot must end in a BOOKED card; a fresh chase must be escapable by getting far away unseen.
export const query = '?test&seed=2';
export async function run(t) {
  const st = () => t.eval(`(() => { const g = __ditbury; const s = g.state; const w = s.wanted; const pol = g.sim.police;
    const near = pol.units.map((u) => Math.round(Math.hypot(u.x - s.player.x, u.z - s.player.z))).sort((a, b) => a - b);
    return { phase: s.phase, mode: s.player.mode, stars: w.stars, seen: w.seen, search: w.search ? Math.round(w.search.r) : null, evade: +w.evade.toFixed(1),
      units: pol.units.length, nearest: near.slice(0, 3), officers: pol.officers.length, arrest: +pol.arrest.toFixed(2), money: s.money, booked: s.stats.timesBooked }; })()`);
  await t.eval(`(() => { const g = __ditbury; const s = g.state; const p = s.player;
    const car = g.sim.fleet.spawn('sedan', p.x + 4, p.z - 3.7, Math.PI / 2, '#2e86de');
    p.x = car.x + 0.3; p.z = car.z - 2.6; return true; })()`);
  await t.hold({ 'tap:enterExit': 1 }, 40);
  await t.eval(`(() => { const g = __ditbury; const s = g.state; const m = g.sim;
    const { addWantedStar } = window.__wanted ?? {}; return true; })()`);
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 2, 'Vehicle theft', g.state.player.x, g.state.player.z); return g.state.wanted.stars; })()`);
  t.log('2 stars given', await st());
  for (let k = 0; k < 6; k++) {
    await t.hold({ forward: 1 }, 60);
    await t.hold({ back: 1 }, 30);
    t.log(`chase t+${(k + 1) * 1.5}s`, await st());
  }
  await t.shot('p7-chase.jpg');
  await t.hold({}, 300);
  t.log('sat still in the car 5 s', await st());
  await t.hold({ 'tap:enterExit': 1 }, 10);
  for (let k = 0; k < 6; k++) {
    await t.hold({}, 120);
    t.log(`on foot, standing t+${(k + 1) * 2}s`, await st());
    if ((await st()).phase === 'result') { await t.shot('p7-booked.jpg'); break; }
  }
  await t.hold({}, 330);
  t.log('after card', await st());
  await t.shot('p7-released.jpg');
  // escape test: two stars again, then teleport far away out of sight and wait
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 2, 'Vehicle theft', g.state.player.x, g.state.player.z); return true; })()`);
  await t.hold({}, 120);
  t.log('second heat', await st());
  await t.eval(`(() => { const p = __ditbury.state.player; p.x = 380; p.z = -380; return true; })()`);
  for (let k = 0; k < 8; k++) {
    await t.hold({}, 120);
    const s = await st();
    t.log(`hiding t+${(k + 1) * 2}s`, s);
    if (s.stars === 0) break;
  }
  await t.shot('p7-evaded.jpg');
}
