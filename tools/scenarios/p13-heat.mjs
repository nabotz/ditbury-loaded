// P13 check, the top of the wanted scale: driving a stolen car down an avenue at four stars, a DPD
// roadblock is set up across a crossing ahead (two cruisers, officers out); at five stars DPD Air
// One flies in, circles with its searchlight, its marksman fires, and it can be shot down. The
// response panel under the stars lists the units with what each is doing.
//   node tools/playtest.mjs tools/scenarios/p13-heat.mjs
export const query = '?test&seed=3';

const STATUS = `(() => { const g = __ditbury; const s = g.state; const p = s.player; const sim = g.sim; const h = sim.helicopter.list[0];
  return { stars: s.wanted.stars, hp: Math.round(p.health), mode: p.mode, pos: [Math.round(p.x), Math.round(p.z)],
    units: sim.police.units.map((c) => c.ai && c.ai.mode).join(','), officers: sim.police.officers.length,
    roadblocks: sim.roadblocks.list.map((b) => ({ id: b.id, at: [Math.round(b.x), Math.round(b.z)], d: Math.round(Math.hypot(b.x - p.x, b.z - p.z)) })),
    heli: h ? { mode: h.mode, sees: h.sees, y: Math.round(h.y), d: Math.round(Math.hypot(h.x - p.x, h.z - p.z)), health: Math.round(h.health) } : null,
    policeShots: s.shots.filter((x) => x.by === 'police').length,
    response: document.querySelector('#hud-response').textContent,
    panel: [...document.querySelectorAll('.hud-units .unit')].map((u) => u.textContent).slice(0, 5),
    foot: document.querySelector('.units-foot')?.textContent ?? '' }; })()`;

// Drives the car south along x = -1.75 (one lane of the avenue), steering back towards that line
// whenever it drifts, one fixed step at a time.
const DRIVE = (steps) => `(() => { const g = __ditbury; const car = g.state.player.car;
  for (let i = 0; i < ${steps}; i++) {
    const e = (car.x + 1.75) * 0.2 + Math.sin(car.heading) * 2;
    g.input.script = { forward: 1, left: e > 0.15, right: e < -0.15 };
    g.steps(1, false);
  }
  g.input.script = null; g.render(); return true; })()`;

export async function run(t) {
  const st = () => t.eval(STATUS);
  // a Vortex GT heading south down the avenue from the north edge of town, already wanted
  await t.eval(`(() => { const g = __ditbury; const sim = g.sim; const p = g.state.player;
    const car = sim.fleet.spawn('sports', -1.75, -420, 0, '#ff3b30');
    car.driver = 'player'; Object.assign(p, { mode: 'car', car, x: car.x, z: car.z, heading: 0 });
    g.cam.yaw = 0;
    sim.state.wanted.stars = 3; return true; })()`);
  await t.hold({}, 5);
  await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 4; s.wanted.tracked = 6; return true; })()`);
  await t.eval(DRIVE(60));
  t.log('four stars, driving', await st());
  await t.eval(DRIVE(240));
  const four = await st();
  t.log('a roadblock ahead?', four);
  t.check('wanted 4 stars: a DPD roadblock goes up ahead', four.roadblocks.length > 0, four.roadblocks);
  t.check('wanted 4 stars: the response list names the units with tags', four.panel.length >= 2, four.panel);
  await t.shot('p13-roadblock.jpg');
  // five stars: Air One
  await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 5; s.wanted.tracked = 6; return true; })()`);
  await t.eval(DRIVE(600));
  t.log('five stars, 10 s later', await st());
  await t.eval(DRIVE(600));
  const five = await st();
  t.log('five stars, 20 s later', five);
  t.check('wanted 5 stars: DPD Air One flies in and hunts', !!five.heli && five.heli.d < 250, five.heli);
  await t.shot('p13-air-one.jpg');
  // shoot it down: Andrei steps out with the Wasp SMG and empties clips at it
  await t.eval(`(() => { const g = __ditbury; const sim = g.sim; const p = g.state.player; sim.leaveCar();
    sim.state.player.arsenal.owned.push('smg'); sim.state.player.arsenal.clip.smg = 40; sim.state.player.arsenal.spare.smg = 400; sim.state.player.arsenal.current = 'smg';
    p.health = 100; p.armor = 100; return true; })()`);
  // the mouse puts the crosshair on Air One: turn to it, and nudge the pitch until the camera's
  // centre ray points at its cabin
  await t.eval(`(() => { const g = __ditbury; const p = g.state.player;
    for (let i = 0; i < 900; i++) { const h = g.sim.helicopter.list[0]; if (!h || h.mode === 'falling') break;
      p.health = Math.max(p.health, 60);
      g.cam.yaw = Math.atan2(h.x - p.x, h.z - p.z);
      const r = g.cam.ray; const vx = h.x - r.ox, vy = h.y - 1 - r.oy, vz = h.z - r.oz;
      g.cam.pitch += (r.dy - vy / Math.hypot(vx, vy, vz)) * 1.2;
      g.input.script = { aim: 1, fire: 1 }; g.steps(1, false); }
    g.input.script = null; g.render(); return true; })()`);
  t.log('shooting at Air One', await st(), await t.eval(`[...document.querySelectorAll('.feed-card b')].map((b) => b.textContent)`));
  await t.hold({}, 240);
  const after = await st();
  t.log('after the fall', after);
  t.check('combat: Air One can be shot down with the Wasp', !after.heli || after.heli.mode === 'falling' || after.heli.health <= 0, after.heli);
}
