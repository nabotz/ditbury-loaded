// P15 check: BLACK TIE and KILL SWITCH played with the test driver's keys, from Charles's yard,
// then the ending and the credits.
// BLACK TIE: the yard truck to the Harborside quay, a Riptide 24 from its berth, out along the
// shore and round the end of the pier to GOLDEN PARACHUTE, step aboard at the stern, lift the
// keycard off Preston (hold E), back to the boat through MADDOX SECURE, three stars: run out to
// sea until they are gone, then to Charles on the quay.
// KILL SWITCH: the yard truck to HYPERFLOP Tower, on foot into the core cage through the night
// shift, hold E at the console, five stars (P15_SKIP_HEAT=1 clears them, set-up only: the test
// driver cannot lose five), home, the epilogue and the credits, Enter.
//   P15_PART=tie|kill|both SEED=n node tools/playtest.mjs tools/scenarios/p15-missions.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

// test mode, seeded by SEED (default 1), so a failing run can be replayed exactly
export const query = `?test&seed=${process.env.SEED ?? 1}`;
const PART = process.env.P15_PART ?? 'both';

const STATUS = `(() => { const g = __ditbury; const s = g.state; const st = s.story; const p = s.player; const sec = g.sim.security;
  return { phase: s.phase, job: st.active ? st.active.id + '#' + st.active.stage : null, done: st.done.join(','),
    card: st.card ? st.card.kind + ':' + st.card.title + ':' + st.card.lines.join('/') : null,
    objective: document.querySelector('.obj-title').textContent + ' | ' + document.querySelector('.obj-text').textContent,
    sub: document.querySelector('#hud-subtitle').textContent, money: Math.round(s.money), stars: s.wanted.stars,
    hp: Math.round(p.health) + '/' + Math.round(p.armor), mode: p.mode, pos: [Math.round(p.x), Math.round(p.z)], y: p.y.toFixed(1),
    car: p.car ? p.car.spec.name + ' ' + Math.round(p.car.health) + '%' : null,
    guards: sec.guards.map((x) => x.mode[0]).join(''), maddox: sec.vips[0]?.mode ?? null, drones: g.sim.drones.list.map((d) => d.mode[0]).join(''),
    glides: g.sim.traffic.drivers.filter((c) => c.type === 'robotaxi').map((c) => Math.round(Math.abs(c.forward))).join(','),
    ending: st.ending ? JSON.stringify(st.ending) : null, credits: document.querySelector('.credits')?.style.display !== 'none' }; })()`;

const pilot = (call) => `(() => { const g = __ditbury; return __pilot.${call.replace('driveTo(g, ', 'driveTo(g, __pilot.mods, ')}; })()`;
const doorOf = (expr) => `(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = ${expr}; return __pilot.walkTo(g, m.doorPoint(car), 0.8, 4000); })()`;
const yard = `__ditbury.world.city.landmarks.towYard`;
const nearestTruck = `g.sim.fleet.cars.filter((c) => c.type === 'truck' && !c.driver).sort((a, b) => Math.hypot(a.x - g.state.player.x, a.z - g.state.player.z) - Math.hypot(b.x - g.state.player.x, b.z - g.state.player.z))[0]`;

// At the helm, like a player: W held, A/D towards each waypoint in turn (the rudder needs
// speed), easing off for the last one.
const SAIL = `(path, arrive, maxSteps, top) => { const g = __ditbury; const p = g.state.player; let i = 0; let steps = 0;
  for (; steps < maxSteps && i < path.length; steps++) {
    if (g.state.phase !== 'play' || p.mode !== 'car') break;
    const boat = p.car; const w = path[i];
    const dx = w.x - boat.x; const dz = w.z - boat.z; const d = Math.hypot(dx, dz);
    if (d < arrive) { i++; continue; }
    let a = Math.atan2(dx, dz) - boat.heading; a = Math.atan2(Math.sin(a), Math.cos(a));
    const last = i === path.length - 1;
    // the rudder needs some speed, but a hard turn at full throttle only circles the mark
    const turn = Math.abs(a) > 0.9 ? 7 : Math.abs(a) > 0.4 ? 14 : top;
    const want = Math.min(turn, last ? 3 + d * 0.6 : top);
    g.input.script = { forward: boat.forward < want ? 1 : 0, back: boat.forward > want + 4 ? 1 : 0, left: a > 0.06 ? 1 : 0, right: a < -0.06 ? 1 : 0 };
    g.tick();
  }
  for (let k = 0; k < 120 && p.mode === 'car' && Math.abs(p.car.forward) > 0.6; k++) { g.input.script = { back: 1 }; g.tick(); }
  g.input.script = null;
  return { reached: i, of: path.length, steps, at: [Math.round(p.x), Math.round(p.z)] }; }`;

// The fight, as in p14: the nearest guard who can be seen, aim held, short bursts when locked,
// circling round cover when nobody can be locked.
const FIGHT = `(maxSteps) => { const g = __ditbury; const p = g.state.player; const sec = g.sim.security; let steps = 0; let blind = 0;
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
    const a = p.arsenal;
    const dry = a.current !== 'fists' && a.clip[a.current] + a.spare[a.current] === 0;
    const close = Math.hypot(t.x - p.x, t.z - p.z) < 7;
    const circling = blind > 50 && close;
    g.input.script = { aim: 1, fire: p.aim.target && steps % 14 < 6 ? 1 : 0, forward: blind > 50 && !close ? 1 : 0, [strafe]: circling || (blind <= 50 && steps % 90 < 25) ? 1 : 0 };
    if (dry) g.input.script['tap:slot' + (a.current === 'smg' ? 2 : 3)] = 1;
    g.tick();
  }
  g.input.script = null;
  return { steps, up: sec.guards.filter((x) => x.mode !== 'out' && x.mode !== 'knocked').length, hp: Math.round(p.health) + '/' + Math.round(p.armor), at: [Math.round(p.x), Math.round(p.z)] }; }`;

async function toYardRing(t, st) {
  // set-up only: Andrei is put on foot at the yard gate; the job itself is played from there
  await t.eval(`(() => { const g = __ditbury; const y = ${yard}; const p = g.state.player; if (p.mode === 'car') { p.car.driver = null; p.car = null; } Object.assign(p, { mode: 'foot', x: y.gate.x, z: y.gate.z - 3 }); return true; })()`);
  await t.hold({}, 10);
  const ring = await t.eval(`(() => { const y = ${yard}; return { x: y.gate.x + 5, z: y.gate.z + 7 }; })()`);
  t.log('walk into the ring', await t.eval(pilot(`walkTo(g, ${JSON.stringify(ring)}, 1.5, 3000)`)));
  await t.hold({}, 30);
  t.log('job started', (await st()).job);
}

async function truckOutOfYard(t) {
  t.log('to the truck', await t.eval(doorOf(nearestTruck)));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  const out = await t.eval(`(() => { const y = ${yard}; return [{ x: y.gate.x, z: y.gate.z + 4 }, { x: y.gate.x, z: y.gate.z - 6 }]; })()`);
  t.log('out of the yard', await t.eval(pilot(`driveTo(g, null, 4, 2000, { path: ${JSON.stringify(out)}, top: 6 })`)));
}

async function homeAndPark(t, st, label) {
  const gate = await t.eval(`(() => { const y = ${yard}; return { x: y.gate.x, z: y.gate.z - 8 }; })()`);
  t.log('to the yard', await t.eval(pilot(`driveTo(g, ${JSON.stringify(gate)}, 6, 20000, { evade: true })`)));
  const inside = await t.eval(`(() => { const y = ${yard}; return [{ x: y.gate.x, z: y.gate.z - 4 }, { x: y.gate.x, z: y.gate.z + 4 }, { x: y.gate.x + 5, z: y.gate.z + 7 }]; })()`);
  t.log('into the ring', await t.eval(pilot(`driveTo(g, null, 2.5, 3000, { path: ${JSON.stringify(inside)}, top: 5 })`)));
  await t.hold({}, 60);
  t.log(`${label} done?`, await st());
}

async function blackTie(t, st) {
  await toYardRing(t, st);
  await truckOutOfYard(t);
  t.log('to the docks', await t.eval(pilot(`driveTo(g, { x: -26, z: 480 }, 8, 12000)`)), (await st()).pos);
  await t.hold({ 'tap:enterExit': 1 }, 45);
  const berth = await t.eval(`(() => { const b = __ditbury.world.city.marina.berths.find((x) => x.where === 'quay'); return { x: b.x, z: b.z }; })()`);
  t.log('across the apron', await t.eval(pilot(`walkTo(g, { x: ${berth.x}, z: 500 }, 1.5, 3000)`)));
  t.log('to the berth', await t.eval(doorOf(`g.sim.fleet.nearest(${berth.x}, ${berth.z}, 4, (c) => c.spec.boat)`)));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  t.log('at the helm?', await st());
  await t.shot('p15-tie-boat.jpg');
  const out = [{ x: -10, z: 575 }, { x: 120, z: 640 }, { x: 280, z: 718 }, { x: 340, z: 718 }, { x: 400, z: 694 }, { x: 430, z: 676 }];
  t.log('to GOLDEN PARACHUTE', await t.eval(`(${SAIL})(${JSON.stringify(out)}, 7, 9000, 26)`), (await st()).objective);
  t.log('nose to her transom', await t.eval(`(${SAIL})([{ x: 441.5, z: 676 }], 2.5, 900, 6)`));
  await t.hold({ 'tap:enterExit': 1 }, 40);
  const aboard = await st();
  t.log('aboard?', aboard.mode, aboard.pos, aboard.y, aboard.job, aboard.sub);
  await t.hold({}, 200);
  await t.shot('p15-tie-party.jpg');
  const behind = await t.eval(`(() => { const v = __ditbury.sim.security.vips[0]; return { x: v.x - 1.2, z: v.z + 0.3 }; })()`);
  t.log('behind Preston', await t.eval(pilot(`walkTo(g, ${JSON.stringify(behind)}, 0.5, 600)`)));
  await t.hold({ interact: 1 }, 20);
  t.log('prompt', await t.eval(`document.querySelector('.interact').textContent`));
  await t.hold({ interact: 1 }, 150);
  t.log('lifted?', await st());
  await t.shot('p15-tie-lifted.jpg');
  t.log('back to the boat', await t.eval(doorOf('g.state.story.active.vars.boat')));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  t.log('away', await st());
  // three stars over the water: straight out to sea, well past the drones, and wait there
  const sea = [{ x: 400, z: 760 }, { x: 300, z: 900 }, { x: 150, z: 1050 }];
  t.log('out to sea', await t.eval(`(${SAIL})(${JSON.stringify(sea)}, 10, 6000, 40)`));
  for (let k = 0; k < 6 && (await st()).stars > 0; k++) await t.hold({}, 300);
  t.log('heat?', (await st()).stars, (await st()).objective);
  const back = [{ x: 60, z: 900 }, { x: 0, z: 620 }, { x: -30, z: 566 }, { x: -35, z: 553 }];
  t.log('to the quay', await t.eval(`(${SAIL})(${JSON.stringify(back)}, 6, 9000, 30)`));
  await t.hold({}, 60);
  t.log('BLACK TIE done?', await st());
  await t.shot('p15-tie-passed.jpg');
}

async function killSwitch(t, st) {
  await toYardRing(t, st);
  const smg = await t.eval(`(() => { const it = __ditbury.sim.pickups.items.find((i) => i.kind === 'smg' && !i.drop); return { x: it.x, z: it.z }; })()`);
  t.log('the yard SMG', await t.eval(pilot(`walkTo(g, ${JSON.stringify(smg)}, 0.8, 3000)`)));
  await truckOutOfYard(t);
  const core = await t.eval(`(() => { const c = __ditbury.world.city.landmarks.core; return { gate: c.gate, console: c.console, x1: c.cage.x1 }; })()`);
  t.log('to HYPERFLOP Tower', await t.eval(pilot(`driveTo(g, { x: 96, z: ${core.gate.z + 26} }, 8, 14000)`)), (await st()).pos);
  await t.hold({ 'tap:enterExit': 1 }, 45);
  t.log('weapon', await t.eval(`(() => { const a = __ditbury.state.player.arsenal; return a.owned.join(','); })()`));
  await t.hold({ 'tap:slot3': 1 }, 5);
  t.log('to the gate', await t.eval(pilot(`walkTo(g, { x: ${core.x1 + 3}, z: ${core.gate.z} }, 1.2, 1500)`)), (await st()).job);
  for (let k = 0; k < 10; k++) {
    const r = await t.eval(`(${FIGHT})(240)`);
    const s = await st();
    t.log(`fight ${k}`, r, s.guards, s.job);
    if (k === 1) await t.shot('p15-kill-fight.jpg');
    if (r.up === 0 || s.phase !== 'play' || !s.job) break;
  }
  const spot = { x: core.console.x + 1, z: core.console.z };
  t.log('to the console', await t.eval(pilot(`walkTo(g, ${JSON.stringify(spot)}, 0.6, 1500)`)), (await st()).job);
  await t.hold({ interact: 1 }, 120);
  t.log('prompt', await t.eval(`document.querySelector('.interact').textContent`));
  await t.shot('p15-kill-switch.jpg');
  await t.hold({ interact: 1 }, 300);
  t.log('killed?', await st());
  await t.hold({}, 120);
  t.log('city after', await st());
  await t.shot('p15-kill-dark.jpg');
  if (process.env.P15_SKIP_HEAT) await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; g.sim.standDown(); w.clearWanted(g.state, true); return true; })()`);
  t.log('out through the gate', await t.eval(pilot(`walkTo(g, { x: ${core.x1 + 2}, z: ${core.gate.z} }, 1, 1500)`)));
  t.log('to the Zipline at the kerb', await t.eval(doorOf('g.state.story.active.vars.bike')));
  await t.hold({ 'tap:enterExit': 1 }, 50);
  t.log('riding?', (await st()).car);
  await homeAndPark(t, st, 'KILL SWITCH');
  await t.shot('p15-kill-passed.jpg');
  for (let k = 0; k < 8 && !(await st()).credits; k++) await t.hold({}, 600);
  const credits = await st();
  t.log('credits', credits);
  t.check('ending: the epilogue and the credits roll after KILL SWITCH', credits.credits, credits.ending);
  await t.hold({}, 400);
  await t.shot('p15-credits.jpg');
  await t.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' })), true`);
  await t.hold({}, 10);
  const after = await st();
  t.log('after Enter', after);
  t.check('ending: Enter closes the credits and free roam goes on', !after.credits && after.phase === 'play', after);
}

export async function run(t) {
  const st = () => t.eval(STATUS);
  await t.eval(AUTOPILOT_SOURCE);
  // set-up only: the first six jobs count as done, with what they paid
  await t.eval(`(async () => { const r = await import('./src/missions/mission-runner.js'); const g = __ditbury; r.endStory(g.sim); g.state.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car', 'live-fire', 'open-source']; g.state.money = 14150; return true; })()`);
  if (PART !== 'kill') await blackTie(t, st);
  if (PART === 'kill') await t.eval(`(() => { __ditbury.state.story.done.push('black-tie'); return true; })()`);
  if (PART !== 'tie') await killSwitch(t, st);
  const end = await st();
  t.log('final', end);
  if (PART !== 'kill') t.check('JOB 7/8 BLACK TIE passed (speedboat to the yacht, keycard lifted)', end.done.includes('black-tie'), end.done);
  if (PART !== 'tie') t.check('JOB 8/8 KILL SWITCH passed (the core switched off, escaped at five stars)', end.done.includes('kill-switch'), end.done);
}
