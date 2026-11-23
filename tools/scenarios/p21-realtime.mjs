// P21 real-time check: the game as a player gets it, with no ?test and no ?shot, on its own frame
// loop, driven by real key presses through the browser: the title, Enter for a new game, a walk,
// a parked car taken with F and driven off, a star, the city map (M) and the pause menu (Esc).
// The page must log no error or exception, and the frame rate is measured over the whole run.
//   node tools/playtest.mjs tools/scenarios/p21-realtime.mjs
export const query = `?seed=${process.env.SEED ?? 1}`;

const STATE = `(() => { const g = __ditbury; const s = g.state; const p = s.player; const c = p.car;
  return { phase: s.phase, mode: p.mode, at: [Math.round(p.x), Math.round(p.z)], kmh: c ? Math.round(Math.abs(c.forward) * 3.6) : 0, stars: s.wanted.stars,
    stolen: s.stats.carsStolen, map: g.mapUi.visible, paused: g.pause.visible, title: document.querySelector('.title-screen').classList.contains('show') }; })()`;

export async function run(t) {
  // a first visit: no save, default settings
  await t.eval(`localStorage.clear(), location.reload(), true`);
  await t.wait(3000);
  await t.eval(`new Promise((r) => { const w = () => (window.__ditbury && window.__ditbury.ready ? r(true) : setTimeout(w, 200)); w(); })`);
  // count drawn frames from here to the end
  await t.eval(`(() => { window.__frames = 0; window.__t0 = performance.now(); const f = () => { window.__frames++; requestAnimationFrame(f); }; requestAnimationFrame(f); return true; })()`);
  const st = () => t.eval(STATE);
  await t.wait(1500);
  const title = await st();
  t.check('real time: the title screen with the city flying by', title.phase === 'title' && title.title, title);

  await t.key('Enter');
  await t.wait(800);
  const play = await st();
  t.check('real time: Enter starts a new game', play.phase === 'play' && !play.title, play);

  await t.key('KeyW', 1500);
  await t.wait(200);
  const walked = await st();
  t.check('real time: W walks Andrei down the street', Math.hypot(walked.at[0] - play.at[0], walked.at[1] - play.at[1]) > 2, { from: play.at, to: walked.at });

  // set-up: someone's hatchback at the kerb, Andrei at its door; then F for real
  await t.eval(`(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const p = g.state.player;
    const car = g.sim.fleet.spawn('hatch', p.x + 4, p.z + 4, Math.PI / 2, '#54a0ff'); const d = m.doorPoint(car); p.x = d.x; p.z = d.z; return true; })()`);
  await t.wait(300);
  await t.key('KeyF');
  await t.wait(1500);
  const inCar = await st();
  t.check('real time: F takes the parked car', inCar.mode === 'car' && inCar.stolen >= 1, inCar);

  await t.key('KeyW', 2500);
  const driving = await st();
  t.check('real time: W drives it away', driving.kmh > 15 || Math.hypot(driving.at[0] - inCar.at[0], driving.at[1] - inCar.at[1]) > 15, { kmh: driving.kmh, from: inCar.at, to: driving.at });

  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 1, 'Reckless driving', g.state.player.x, g.state.player.z); return true; })()`);
  await t.key('KeyW', 1500);
  const wanted = await st();
  t.check('real time: a star is on and the chase runs', wanted.stars >= 1 && wanted.phase === 'play', wanted);

  await t.key('KeyM');
  await t.wait(600);
  const map = await st();
  t.check('real time: M opens the city map', map.map && map.phase === 'paused', map);
  await t.key('KeyM');
  await t.wait(600);
  t.check('real time: M again goes back to the street', (await st()).phase === 'play');

  await t.key('Escape');
  await t.wait(600);
  const paused = await st();
  t.check('real time: Esc pauses with the STATS page', paused.paused && paused.phase === 'paused', paused);
  await t.key('Escape');
  await t.wait(600);
  t.check('real time: Esc again resumes', (await st()).phase === 'play');

  const fps = await t.eval(`Math.round(window.__frames / ((performance.now() - window.__t0) / 1000) * 10) / 10`);
  t.log('fps over the run', fps);
  t.check('real time: the frame loop keeps running (fps logged)', fps > 20, { fps });
  const bad = t.logs.filter((l) => /^\[(error|exception)\]/.test(l) && !l.includes('favicon'));
  t.check('real time: no console error or exception', bad.length === 0, bad.slice(0, 5));
}
