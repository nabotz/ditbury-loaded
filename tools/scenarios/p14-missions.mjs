// P14 check: LIVE FIRE and OPEN SOURCE played with the test driver's keys, from Charles's yard.
// LIVE FIRE: the Wasp SMG from the yard, the yard truck to the Sunpier boulevard, on foot through
// the crowd to the front, MADDOX SECURE opens fire, down all six with the mouse on the nearest
// guard, three stars when the jammer drops, back to the truck, shake the DPD, home.
// OPEN SOURCE: the yard truck to each of Preston's three boards in turn, hold E at its service
// panel (each one adds a star), the city's billboards go over to the leak, lose the heat, home.
//   P14_PART=fire|source|both SEED=n node tools/playtest.mjs tools/scenarios/p14-missions.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

export const query = `?test&seed=${process.env.SEED ?? 1}`;
const PART = process.env.P14_PART ?? 'both';

const STATUS = `(() => { const g = __ditbury; const s = g.state; const st = s.story; const p = s.player; const sec = g.sim.security;
  return { phase: s.phase, job: st.active ? st.active.id + '#' + st.active.stage : null, done: st.done.join(','),
    card: st.card ? st.card.kind + ':' + st.card.title + ':' + st.card.lines.join('/') : null,
    objective: document.querySelector('.obj-title').textContent + ' | ' + document.querySelector('.obj-text').textContent,
    sub: document.querySelector('#hud-subtitle').textContent, money: Math.round(s.money), stars: s.wanted.stars,
    hp: Math.round(p.health) + '/' + Math.round(p.armor), mode: p.mode, pos: [Math.round(p.x), Math.round(p.z)],
    car: p.car ? p.car.spec.name + ' ' + Math.round(p.car.health) + '% ' + p.car.forward.toFixed(1) + ' m/s' : null,
    guards: sec.guards.map((x) => x.mode[0]).join(''), maddox: sec.vips[0]?.mode ?? null, jammer: sec.jammer,
    units: document.querySelector('.hud-units')?.textContent.slice(0, 140) ?? '' }; })()`;

const pilot = (call) => `(() => { const g = __ditbury; return __pilot.${call.replace('driveTo(g, ', 'driveTo(g, __pilot.mods, ')}; })()`;
const doorOf = (expr) => `(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = ${expr}; return __pilot.walkTo(g, m.doorPoint(car), 0.8, 4000); })()`;
const yard = `__ditbury.world.city.landmarks.towYard`;
const nearestTruck = `g.sim.fleet.cars.filter((c) => c.type === 'truck' && !c.driver).sort((a, b) => Math.hypot(a.x - g.state.player.x, a.z - g.state.player.z) - Math.hypot(b.x - g.state.player.x, b.z - g.state.player.z))[0]`;

async function toYardRing(t, st) {
  // set-up only: Andrei is put on foot at the yard gate; the job itself is played from there
  await t.eval(`(() => { const g = __ditbury; const y = ${yard}; const p = g.state.player; if (p.mode === 'car') { p.car.driver = null; p.car = null; } Object.assign(p, { mode: 'foot', x: y.gate.x, z: y.gate.z - 3 }); return true; })()`);
  await t.hold({}, 10);
  const ring = await t.eval(`(() => { const y = ${yard}; return { x: y.gate.x + 5, z: y.gate.z + 7 }; })()`);
  t.log('walk into the ring', await t.eval(pilot(`walkTo(g, ${JSON.stringify(ring)}, 1.5, 3000)`)));
  await t.hold({}, 30);
  t.log('job started', await st());
}

async function intoTruck(t, st, label) {
  t.log(`to the truck (${label})`, await t.eval(doorOf(nearestTruck)));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  t.log('in?', (await st()).mode);
}

async function outOfYard(t) {
  const out = await t.eval(`(() => { const y = ${yard}; return [{ x: y.gate.x, z: y.gate.z + 4 }, { x: y.gate.x, z: y.gate.z - 6 }]; })()`);
  t.log('out of the yard', await t.eval(pilot(`driveTo(g, null, 4, 2000, { path: ${JSON.stringify(out)}, top: 6 })`)));
}

async function homeAndPark(t, st, label) {
  await backInACar(t);
  const gate = await t.eval(`(() => { const y = ${yard}; return { x: y.gate.x, z: y.gate.z - 8 }; })()`);
  t.log('to the yard', await t.eval(pilot(`driveTo(g, ${JSON.stringify(gate)}, 6, 20000, { evade: true })`)));
  const inside = await t.eval(`(() => { const y = ${yard}; return [{ x: y.gate.x, z: y.gate.z - 4 }, { x: y.gate.x, z: y.gate.z + 4 }, { x: y.gate.x + 5, z: y.gate.z + 7 }]; })()`);
  t.log('into the ring', await t.eval(pilot(`driveTo(g, null, 2.5, 3000, { path: ${JSON.stringify(inside)}, top: 5 })`)));
  await t.hold({}, 60);
  t.log(`${label} done?`, await st());
}

// The fight, as a player plays it: the camera on the nearest guard who is up (standing ones
// first), aim held, fire when the crosshair has locked, a sidestep now and then, and walking in
// when nobody can be locked for a second (someone is hiding behind the stage).
const FIGHT = `(maxSteps) => { const g = __ditbury; const p = g.state.player; const sec = g.sim.security; let steps = 0; let blind = 0; let locks = 0;
  for (; steps < maxSteps; steps++) {
    if (g.state.phase !== 'play' || p.dying > 0) break;
    const up = sec.guards.filter((x) => x.mode === 'gunfight' || x.mode === 'escort' || x.mode === 'post');
    if (!up.length) break;
    const cost = (x) => Math.hypot(x.x - p.x, x.z - p.z) + (x.crouch > 0.5 ? 25 : 0) + (g.world.collision.raycast(p.x, p.z, x.x, x.z, 1) < 0.999 ? 60 : 0);
    up.sort((a, b) => cost(a) - cost(b));
    const t = up[0];
    g.cam.yaw = Math.atan2(t.x - p.x, t.z - p.z) + 0.03;
    g.cam.pitch = 0.16;
    const strafe = Math.floor(steps / 90) % 2 ? 'left' : 'right';
    blind = p.aim.target ? 0 : blind + 1;
    locks += p.aim.target ? 1 : 0;
    // short bursts, like a player keeping the bloom down; the Bayline 9 when the Wasp is dry
    const a = p.arsenal;
    const dry = a.current !== 'fists' && a.clip[a.current] + a.spare[a.current] === 0;
    // no lock for a second: walk in, and from 7 m circle round whatever he is hiding behind
    const close = Math.hypot(t.x - p.x, t.z - p.z) < 7;
    const circling = blind > 50 && close;
    g.input.script = { aim: 1, fire: p.aim.target && steps % 14 < 6 ? 1 : 0, forward: blind > 50 && !close ? 1 : 0, [strafe]: circling || (blind <= 50 && steps % 90 < 25) ? 1 : 0 };
    if (dry) g.input.script['tap:slot' + (a.current === 'smg' ? 2 : 3)] = 1;
    g.tick();
  }
  g.input.script = null;
  return { steps, locks, shots: g.state.stats.shotsFired, weapon: p.arsenal.current + ' ' + p.arsenal.clip[p.arsenal.current] + '/' + p.arsenal.spare[p.arsenal.current], pitch: g.cam.pitch.toFixed(2),
    up: sec.guards.filter((x) => x.mode !== 'out' && x.mode !== 'knocked').length, hp: Math.round(p.health) + '/' + Math.round(p.armor), at: [Math.round(p.x), Math.round(p.z)],
    guards: sec.guards.filter((x) => x.mode === 'gunfight').map((x) => [Math.round(x.x), Math.round(x.z), x.role, (x.blind ?? 0).toFixed(1)].join(' ')).join(' | ') }; }`;

async function liveFire(t, st) {
  await toYardRing(t, st);
  await t.shot('p14-fire-start.jpg');
  const smg = await t.eval(`(() => { const it = __ditbury.sim.pickups.items.find((i) => i.kind === 'smg' && !i.drop); return { x: it.x, z: it.z }; })()`);
  t.log('the yard SMG', await t.eval(pilot(`walkTo(g, ${JSON.stringify(smg)}, 0.8, 3000)`)), await t.eval(`__ditbury.state.player.arsenal.owned.join(',')`));
  await intoTruck(t, st, 'yard');
  await outOfYard(t);
  t.log('to the Sunpier boulevard', await t.eval(pilot(`driveTo(g, { x: 412, z: 478 }, 8, 14000)`)), await st());
  await t.hold({ 'tap:enterExit': 1 }, 50);
  t.log('aisle', await t.eval(pilot(`walkTo(g, { x: 412, z: 497 }, 1, 2000)`)));
  await t.shot('p14-fire-aisle.jpg');
  t.log('through the crowd', await t.eval(pilot(`walkTo(g, { x: 412, z: 512 }, 1, 2000)`)), await st());
  await t.hold({}, 60);
  t.log('keynote', await st());
  t.log('front row', await t.eval(pilot(`walkTo(g, { x: 412, z: 515.5 }, 0.8, 1000)`)));
  await t.hold({ 'tap:slot3': 1 }, 30);
  t.log('spotted', await st());
  for (let k = 0; k < 10; k++) {
    const r = await t.eval(`(${FIGHT})(240)`);
    const s = await st();
    t.log(`fight ${k}`, r, s.guards, s.maddox, s.job, s.units);
    if (k === 1) await t.shot('p14-fire-fight.jpg');
    if (r.up === 0 || s.phase !== 'play' || !s.job) break;
  }
  await t.hold({}, 30);
  t.log('jammer down', await st());
  await t.shot('p14-fire-dpd.jpg');
  if ((await st()).job !== 'live-fire#3') return;
  // the getaway: one of MADDOX SECURE's black Veloras, parked right there
  t.log('to a black Velora', await t.eval(doorOf(`g.sim.fleet.cars.filter((c) => c.type === 'sedan' && c.paint === '#15171c' && !c.driver).sort((a, b) => Math.hypot(a.x - g.state.player.x, a.z - g.state.player.z) - Math.hypot(b.x - g.state.player.x, b.z - g.state.player.z))[0]`)));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  t.log('off the sand', await t.eval(pilot(`driveTo(g, null, 4, 1500, { path: [{ x: g.state.player.x, z: 500 }, { x: g.state.player.x, z: 482 }], top: 10 })`)));
  // P14_SKIP_HEAT=1: the getaway's stars are cleared as if Andrei had shaken them (the test
  // driver wrecks the Velora at four and five stars more often than it gets away); the job's
  // own ending, home and pay, still runs for real
  if (process.env.P14_SKIP_HEAT) await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; g.sim.standDown(); w.clearWanted(g.state, true); return true; })()`);
  for (let k = 0; k < 8; k++) {
    t.log(`flee ${k}`, await t.eval(pilot(`driveTo(g, null, 0, 600, { flee: true, top: 30 })`)));
    const s = await st();
    t.log(`fleeing ${k}`, s.stars, s.hp, s.pos, s.car, s.job);
    if (k === 1) await t.shot('p14-fire-flee.jpg');
    if (s.stars === 0 || s.phase !== 'play') break;
  }
  await homeAndPark(t, st, 'LIVE FIRE');
  await t.shot('p14-fire-passed.jpg');
}

// Back into the car he came in, or, when it is gone, wrecked or far off, the nearest empty car
// that still runs (never a DPD cruiser: taking one is a crime of its own).
const RIDE = `(() => { const g = __ditbury; const p = g.state.player; const mine = window.__myCar;
  if (mine && g.sim.fleet.cars.includes(mine) && mine.health > 25 && !mine.driver && Math.hypot(mine.x - p.x, mine.z - p.z) < 60) return mine;
  return g.sim.fleet.cars.filter((c) => !c.driver && c.health > 40 && !c.spec.boat && c.type !== 'police' && Math.hypot(c.x - p.x, c.z - p.z) < 90)
    .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null; })()`;

async function backInACar(t) {
  for (let k = 0; k < 3; k++) {
    if ((await t.eval('__ditbury.state.player.mode')) === 'car') return true;
    const r = await t.eval(`(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = ${RIDE}; if (!car) return null; window.__myCar = car; return __pilot.walkTo(g, m.doorPoint(car), 0.8, 1500); })()`);
    t.log('back in a car', r);
    if (!r) return false;
    await t.hold({ 'tap:enterExit': 1 }, 45);
  }
  return (await t.eval('__ditbury.state.player.mode')) === 'car';
}

async function openSource(t, st) {
  await toYardRing(t, st);
  t.log('panels', await t.eval(`__ditbury.state.story.active.vars.panels.map((p) => [Math.round(p.x), Math.round(p.z), p.board.ad])`));
  await intoTruck(t, st, 'yard');
  await t.eval('(window.__myCar = __ditbury.state.player.car, true)');
  await outOfYard(t);
  for (let n = 0; n < 3; n++) {
    const panel = await t.eval(`(() => { const p = __ditbury.state.player; const pn = __ditbury.state.story.active.vars.panels.filter((x) => !x.done).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return { x: pn.x, z: pn.z, id: pn.id }; })()`);
    // on the way, any stars come first (a cop would cuff him at the panel): evade, then carry on
    t.log(`to panel ${panel.id}`, await t.eval(pilot(`driveTo(g, ${JSON.stringify(panel)}, 7, 14000, { evade: true })`)), (await st()).stars);
    await t.hold({ 'tap:enterExit': 1 }, 45);
    t.log('walk to the panel', await t.eval(pilot(`walkTo(g, ${JSON.stringify(panel)}, 0.9, 1500)`)));
    await t.hold({ interact: 1 }, 30);
    t.log('prompt', await t.eval(`document.querySelector('.interact').textContent + ' ' + document.querySelector('.interact').style.opacity`));
    if (n === 0) await t.shot('p14-source-hacking.jpg');
    await t.hold({ interact: 1 }, 230);
    const s = await st();
    t.log(`hacked ${n + 1}?`, s.objective, s.stars, s.phase, s.job);
    if (s.phase !== 'play' || !s.job) return;
    // P14_SKIP_HEAT=1, set-up only: the stars are cleared as if Andrei had shaken them (the
    // test driver cannot break a 1-star tail in the tow truck inside 90 s; escapes are covered
    // by LIVE FIRE and p11-missions). It checks the rest: the timer, the leak, the pay.
    if (process.env.P14_SKIP_HEAT) await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; g.sim.standDown(); w.clearWanted(g.state, true); return true; })()`);
    await backInACar(t);
  }
  await t.shot('p14-source-leaked.jpg');
  await homeAndPark(t, st, 'OPEN SOURCE');
  await t.shot('p14-source-passed.jpg');
}

export async function run(t) {
  const st = () => t.eval(STATUS);
  await t.eval(AUTOPILOT_SOURCE);
  // set-up only: the first four jobs count as done, with what they paid
  await t.eval(`(async () => { const r = await import('./src/missions/mission-runner.js'); const g = __ditbury; r.endStory(g.sim); g.state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car']; g.state.money = 6650; return true; })()`);
  if (PART !== 'source') await liveFire(t, st);
  if (PART === 'source') await t.eval(`(() => { __ditbury.state.story.done.push('live-fire'); return true; })()`);
  if (PART !== 'fire') await openSource(t, st);
  const end = await st();
  t.log('final', end);
  if (PART !== 'source') t.check('JOB 5/8 LIVE FIRE passed (gunfight with MADDOX SECURE at the launch)', end.done.includes('live-fire'), end.done);
  if (PART !== 'fire') t.check('JOB 6/8 OPEN SOURCE passed (three billboards hacked against the clock)', end.done.includes('open-source'), end.done);
}
