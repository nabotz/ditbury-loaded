// P16 check, the side activities and progression, played with the keys through the test driver:
//   smoke   the city loads with Rick's, 24 posters, three race gantries and the DitCab ranks
//   taxi    a DitCab from its rank, E on duty, a fare picked up and dropped: paid, tipped, rated
//   race    a car into the SUNPIER SPRINT ring, E, countdown, every checkpoint against 3 rivals
//   export  a Kiwi Hatch from traffic to Charles's workshop door: paid, list 1/8
//   posters tear down two Preston posters with E
//   shop    Ricochet Rick's: buy a Bayline 9 and a vest; the workshop: an ENGINE TUNE stage
//   save    the record survives a save and a Continue
//   P16_PART=taxi node tools/playtest.mjs tools/scenarios/p16-activities.mjs
import { AUTOPILOT_SOURCE } from '../autopilot.mjs';

const SEED = Number(process.env.SEED ?? 1);
export const query = `?test&seed=${SEED}`;
const PART = process.env.P16_PART ?? 'smoke';

const STATUS = `(() => { const g = __ditbury; const s = g.state; const p = s.player; const c = p.car;
  return { mode: p.mode, at: [Math.round(p.x), Math.round(p.z)], car: c ? c.spec.name : null, kmh: c ? Math.round(Math.abs(c.forward) * 3.6) : 0,
    money: Math.round(s.money), stars: s.wanted.stars, rep: s.progress.rep, obj: document.querySelector('.obj-title').textContent + ' | ' + document.querySelector('.obj-text').textContent,
    panel: document.querySelector('.hud-activity').style.display === 'none' ? null : document.querySelector('.hud-activity').textContent,
    tally: document.querySelector('.hud-tally').textContent, feed: [...document.querySelectorAll('.feed-card')].map((b) => b.textContent).slice(0, 3) }; })()`;
const pilot = (call) => `(() => { const g = __ditbury; return __pilot.${call.replace('driveTo(g, ', 'driveTo(g, __pilot.mods, ')}; })()`;
const doorOf = (expr) => `(async () => { const m = await import('./src/vehicles/enter-exit.js'); const g = __ditbury; const car = ${expr}; return __pilot.walkTo(g, m.doorPoint(car), 0.8, 4000); })()`;
const until = (cond, steps) => `(() => { const g = __ditbury; for (let i = 0; i < ${steps}; i++) { if (${cond}) return i; g.tick(); } g.render(); return -1; })()`;

async function smoke(t) {
  const city = await t.eval(`(() => { const g = __ditbury; const a = g.sim.activities; return { posters: a.posters.list.length, districts: [...new Set(a.posters.list.map((p) => p.district))],
    cabs: g.sim.fleet.cars.filter((c) => c.type === 'taxi' && !c.driver).length, rick: g.world.city.landmarks.gunShop.door, charlesTruck: g.sim.fleet.cars.filter((c) => c.charles).length }; })()`);
  t.log('city', city);
  t.check('activities: 24 Preston posters across all five districts', city.posters === 24 && city.districts.length === 5, city);
  t.check("activities: DitCab ranks and Ricochet Rick's are in the city", city.cabs >= 2 && !!city.rick, city);
  await t.hold({}, 60);
  t.log('hud', await t.eval(STATUS));
  await t.eval(`(() => { const p = __ditbury.state.player; const d = __ditbury.world.city.landmarks.gunShop.door; p.x = d.x + 4; p.z = d.z - 6; __ditbury.cam.yaw = Math.atan2(d.x - p.x, d.z - p.z) ; return true; })()`);
  await t.hold({}, 40);
  await t.shot('p16-rick.jpg');
}

async function taxi(t) {
  // the DitCab at Founders Green
  const cab = await t.eval(`(() => { const c = __ditbury.sim.fleet.cars.filter((c) => c.type === 'taxi' && !c.driver).sort((a, b) => a.x - b.x)[1]; return { x: c.x, z: c.z, id: c.id }; })()`);
  await t.eval(`(() => { const p = __ditbury.state.player; p.x = ${cab.x} + 3; p.z = ${cab.z} + 4; return true; })()`);
  t.log('to the cab', await t.eval(doorOf(`g.sim.fleet.cars.find((c) => c.id === ${cab.id})`)));
  await t.hold({ 'tap:enterExit': 1 }, 40);
  t.log('in the cab', await t.eval(STATUS));
  await t.hold({ 'tap:interact': 1 }, 10);
  t.log('on duty', await t.eval(STATUS));
  t.log('fare waits after', await t.eval(until('g.sim.activities.taxi.fare', 600)));
  const fare = await t.eval(`(() => { const f = __ditbury.sim.activities.taxi.fare; return { name: f.name, lane: f.pickup.lane, street: f.pickup.street }; })()`);
  t.log('fare', fare);
  // off the kerb into the eastbound lane first
  t.log('off the kerb', await t.eval(pilot(`driveTo(g, null, 3, 600, { path: [{ x: ${cab.x} + 16, z: ${cab.z} - 5.5 }, { x: ${cab.x} + 30, z: ${cab.z} - 6.6 }], top: 7 })`)));
  t.log('to the pickup', await t.eval(pilot(`driveTo(g, ${JSON.stringify(fare.lane)}, 5, 12000)`)), (await t.eval(STATUS)).obj);
  await t.hold({ back: 1 }, 30);
  t.log('boarded after', await t.eval(until("g.sim.activities.taxi.fare?.stage === 'ride'", 300)));
  const drop = await t.eval(`(() => { const f = __ditbury.sim.activities.taxi.fare; return f && { lane: f.drop.lane, par: f.par }; })()`);
  t.log('drop', drop, await t.eval(STATUS));
  await t.shot('p16-taxi.jpg');
  t.log('to the drop', await t.eval(pilot(`driveTo(g, ${JSON.stringify(drop.lane)}, 5, 16000)`)));
  await t.hold({ back: 1 }, 30);
  await t.hold({}, 20);
  const record = await t.eval('__ditbury.state.progress');
  t.log('dropped', await t.eval(STATUS), record);
  t.check('Human Taxi: a fare picked up and dropped is paid and counted', record.fares >= 1 && record.faresEarned > 0, { fares: record.fares, earned: record.faresEarned });
}

async function race(t) {
  const ring = await t.eval(`(async () => { const r = await import('./src/activities/street-races.js'); return r.startRing(r.STREET_RACES[0]); })()`);
  // a Vortex GT parked by the ring, as if Andrei had brought it
  await t.eval(`(() => { const g = __ditbury; const car = g.sim.fleet.spawn('sports', ${ring.x} - 30, ${ring.z}, Math.PI / 2, '#ff3b30'); car.owned = true; const p = g.state.player; p.x = car.x - 2; p.z = car.z - 3; return true; })()`);
  t.log('to the car', await t.eval(doorOf(`g.sim.fleet.cars.filter((c) => c.owned).pop()`)));
  await t.hold({ 'tap:enterExit': 1 }, 40);
  t.log('into the ring', await t.eval(pilot(`driveTo(g, null, 3, 2000, { path: [${JSON.stringify(ring)}], top: 6 })`)));
  await t.hold({ back: 1 }, 30);
  t.log('at the start', await t.eval(STATUS));
  await t.hold({ 'tap:interact': 1 }, 30);
  t.log('countdown', await t.eval(STATUS));
  await t.shot('p16-race-grid.jpg');
  await t.hold({}, 160);
  const cps = await t.eval(`(async () => { const r = await import('./src/activities/street-races.js'); return r.STREET_RACES[0].checkpoints; })()`);
  for (let i = 0; i < cps.length; i++) {
    const res = await t.eval(pilot(`driveTo(g, ${JSON.stringify(cps[i])}, 10, 9000, { race: true })`));
    await t.hold({ forward: 1 }, 1); // one rendered frame, so the HUD and canvas are current
    t.log(`cp ${i + 1}`, res.arrived, (await t.eval(STATUS)).panel);
    if (i === 0 || i === 2) await t.shot(`p16-race-cp${i + 1}.jpg`);
    if (!(await t.eval('!!__ditbury.sim.activities.races.race'))) break;
  }
  await t.hold({}, 10);
  const best = await t.eval('__ditbury.state.progress.raceBest');
  t.log('race over', await t.eval(STATUS), best);
  t.check('street race: SUNPIER SPRINT runs every checkpoint to the finish with a time', !(await t.eval('!!__ditbury.sim.activities.races.race')) && Object.keys(best ?? {}).length > 0, best);
}

async function exportCar(t) {
  await t.eval(`(() => { const s = __ditbury.state; s.story.done = ['final-shift', 'cold-start']; return true; })()`);
  const yard = await t.eval('__ditbury.world.city.landmarks.towYard');
  // a Kiwi Hatch parked outside the yard gate
  await t.eval(`(() => { const g = __ditbury; const car = g.sim.fleet.spawn('hatch', ${yard.gate.x} + 20, ${yard.gate.z} - 12, -Math.PI / 2, '#9be15d'); const p = g.state.player; p.x = car.x + 2; p.z = car.z - 3; car.tag = 'export'; return true; })()`);
  t.log('to the hatch', await t.eval(doorOf(`g.sim.fleet.cars.find((c) => c.tag === 'export')`)));
  await t.hold({ 'tap:enterExit': 1 }, 40);
  t.log('in the hatch', await t.eval(STATUS));
  const gate = { x: yard.gate.x, z: yard.gate.z - 9 };
  // through the gate and round Charles's parked tow truck to the workshop door (the path COLD
  // START's delivery takes in p10; straight across, the driver ran into the truck)
  const inside = [{ x: yard.gate.x, z: yard.gate.z + 8 }, { x: yard.gate.x - 3, z: yard.gate.z + 31 }, { x: yard.garage.x, z: yard.garage.z - 2 }];
  t.log('to the gate', await t.eval(pilot(`driveTo(g, ${JSON.stringify(gate)}, 6, 4000)`)));
  t.log('to the door', await t.eval(pilot(`driveTo(g, null, 2.5, 3000, { path: ${JSON.stringify(inside)}, top: 5 })`)));
  await t.hold({ back: 1 }, 40);
  await t.hold({}, 20);
  const exported = await t.eval('__ditbury.state.progress.exported');
  t.log('exported', await t.eval(STATUS), exported);
  t.check("export list: a Kiwi Hatch delivered to Charles's door counts 1/8", exported.includes('hatch'), exported);
}

async function posters(t) {
  const list = await t.eval(`(async () => { const m = await import('./src/activities/preston-posters.js'); return __ditbury.sim.activities.posters.list.slice(0, 2).map((p) => ({ ...m.posterFoot(p), id: p.id, district: p.district })); })()`);
  for (const foot of list) {
    await t.eval(`(() => { const p = __ditbury.state.player; p.x = ${foot.x} + 5; p.z = ${foot.z} + 5; return true; })()`);
    t.log('walk to poster', foot.district, await t.eval(pilot(`walkTo(g, ${JSON.stringify(foot)}, 0.6, 2000)`)));
    await t.hold({}, 4);
    t.log('prompt', await t.eval(`document.querySelector('.interact-text').textContent + ' ' + document.querySelector('.interact').style.opacity`));
    await t.shot(`p16-poster-${foot.id}.jpg`);
    await t.hold({ 'tap:interact': 1 }, 10);
    t.log('torn', await t.eval(STATUS));
  }
  const torn = await t.eval('__ditbury.state.progress.posters');
  t.check('posters: E tears down two Preston posters', torn.length === 2, torn);
}

async function shop(t) {
  await t.eval(`(() => { const g = __ditbury; g.state.money = 9000; const d = g.world.city.landmarks.gunShop.door; const p = g.state.player; p.x = d.x + 6; p.z = d.z - 8; return true; })()`);
  t.log('to Rick', await t.eval(pilot(`walkTo(g, __ditbury.world.city.landmarks.gunShop.door, 0.8, 2000)`)));
  await t.hold({ 'tap:interact': 1 }, 6);
  t.log('menu', await t.eval(`document.querySelector('.shop-menu').textContent`));
  await t.hold({ 'tap:slot1': 1 }, 6);
  await t.hold({ 'tap:slot4': 1 }, 6);
  await t.shot('p16-shop.jpg');
  const bought = await t.eval(`(() => { const p = __ditbury.state.player; return { owned: p.arsenal.owned, armor: p.armor, money: __ditbury.state.money }; })()`);
  t.log('bought', await t.eval(STATUS), bought);
  t.check("weapon shop: Ricochet Rick's sells a Bayline 9 and a vest", bought.owned.includes('pistol') && bought.armor > 0 && bought.money < 9000, bought);
  await t.hold({ 'tap:interact': 1 }, 6);
  t.log('menu closed', await t.eval(`document.querySelector('.shop-menu').className`));
  const yard = await t.eval('__ditbury.world.city.landmarks.towYard');
  await t.eval(`(() => { const p = __ditbury.state.player; p.x = ${yard.garage.x}; p.z = ${yard.garage.z} - 8; return true; })()`);
  t.log('to the workshop', await t.eval(pilot(`walkTo(g, ${JSON.stringify(yard.garage)}, 2, 2000)`)));
  await t.hold({ 'tap:interact': 1 }, 6);
  await t.hold({ 'tap:slot1': 1 }, 6);
  const upgrades = await t.eval('__ditbury.state.progress.upgrades');
  t.log('workshop', await t.eval(`document.querySelector('.shop-menu').textContent`), upgrades);
  t.check("workshop: Charles fits an ENGINE TUNE stage", upgrades.engine >= 1, upgrades);
  await t.shot('p16-workshop.jpg');
}

async function save(t) {
  await t.eval(`(() => { const s = __ditbury.state; Object.assign(s.progress, { rep: 1500, fares: 3, racesWon: ['harbor-loop'], exported: ['hatch'], posters: [0, 5] }); s.progress.upgrades.engine = 2; return __ditbury.save(); })()`);
  await t.eval(`(() => { const s = __ditbury.state; s.progress.rep = 0; s.progress.fares = 0; return true; })()`);
  const back = await t.eval(`(async () => { const m = await import('./src/systems/save.js'); const s = __ditbury.state; m.loadGame(s); return s.progress; })()`);
  t.log('loaded', back);
  t.check('save: STREET REP, fares, races, exports, posters and upgrades survive a save and load', back.rep === 1500 && back.fares === 3 && back.racesWon.includes('harbor-loop') && back.posters.length === 2 && back.upgrades.engine === 2, back);
  await t.hold({}, 4);
  t.log('hud', await t.eval(STATUS));
}

export async function run(t) {
  await t.eval(AUTOPILOT_SOURCE);
  // every feed card, in order, for the log at the end
  await t.eval(`(() => { const g = __ditbury; const push = g.hud.feed.push; window.__feedLog = []; g.hud.feed.push = (...a) => { __feedLog.push(Math.round(a[3]) + 's ' + a[0] + ' | ' + a[1]); return push(...a); }; return true; })()`);
  try {
    await ({ smoke, taxi, race, export: exportCar, posters, shop, save })[PART](t);
  } finally {
    t.log('feed log', await t.eval('__feedLog'));
  }
}
