// P20 Tier 1 check: the HUD panels (weapon slots, car panel with gear and tyres, heat line, the
// dialogue box with a portrait, the job box with its stage bar and NEXT line, the GPS line), the
// DPD's tactics (a PIT manoeuvre that spins the car, cruisers boxing in, a spike strip at a
// four-star roadblock that bursts the tyres) and the driving combos (near miss, drift, banked).
//   P20_PART=smoke|pit|spikes|combo|gps node tools/playtest.mjs tools/scenarios/p20-tier1.mjs
export const query = `?test&seed=${process.env.SEED ?? 3}`;
const PART = process.env.P20_PART ?? 'smoke';

const STATUS = `(() => { const g = __ditbury; const s = g.state; const p = s.player; const car = p.car; const q = (x) => document.querySelector(x);
  return { stars: s.wanted.stars, mode: p.mode, pos: [Math.round(p.x), Math.round(p.z)], money: Math.round(s.money),
    car: car ? { kmh: Math.round(Math.abs(car.forward) * 3.6), flats: car.flats ?? 0, spin: +(car.spin ?? 0).toFixed(2), health: Math.round(car.health), heading: +car.heading.toFixed(2) } : null,
    slots: [...document.querySelectorAll('.hud-slots .slot')].map((e) => e.innerText.replace(/\\n/g, ' ')),
    vehicle: q('.hud-vehicle').innerText.replace(/\\n/g, ' | '), heat: q('#hud-heat').innerText.replace(/\\n/g, ' '),
    response: q('#hud-response').textContent, gps: q('#hud-gps').textContent,
    objective: q('#hud-objective').innerText.replace(/\\n/g, ' | '),
    units: [...document.querySelectorAll('.hud-units .unit')].map((u) => u.innerText.replace(/\\n/g, ' ')),
    combo: q('.hud-combo').innerText.replace(/\\n/g, ' | '), best: s.progress.bestCombo,
    feed: [...document.querySelectorAll('.feed-card')].map((c) => c.innerText.replace(/\\n/g, ' ')),
    dialogue: q('#hud-subtitle').style.opacity === '1' ? q('#hud-subtitle').innerText.replace(/\\n/g, ' ') : null }; })()`;

// A car for Andrei at (x, z) heading `h`, rolling at `speed` m/s.
const CAR = (type, x, z, h, speed) => `(() => { const g = __ditbury; const sim = g.sim; const p = g.state.player;
  const car = sim.fleet.spawn('${type}', ${x}, ${z}, ${h}); car.driver = 'player';
  car.vx = Math.sin(${h}) * ${speed}; car.vz = Math.cos(${h}) * ${speed}; car.forward = ${speed};
  Object.assign(p, { mode: 'car', car, x: car.x, z: car.z, heading: ${h} }); g.cam.yaw = ${h}; return true; })()`;

// Holds the lane x = lane (driving along z) with the keys, `steps` steps, at up to `top` m/s.
const DRIVE_Z = (lane, steps, extra = '', top = 99) => `(() => { const g = __ditbury; const car = g.state.player.car;
  for (let i = 0; i < ${steps}; i++) {
    const dir = Math.cos(car.heading) >= 0 ? 1 : -1;
    const e = (car.x - (${lane})) * 0.25 * dir + Math.sin(car.heading) * 2 * dir;
    g.input.script = { forward: Math.abs(car.forward) < ${top}, left: e > 0.15, right: e < -0.15 ${extra} };
    g.steps(1, false);
  }
  g.input.script = null; g.render(); return true; })()`;

async function smoke(t, st) {
  await t.eval(CAR('sedan', -1.75, -300, 0, 20));
  await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 3; s.wanted.tracked = 6; return true; })()`);
  await t.eval(DRIVE_Z(-1.75, 240));
  const s = await st();
  t.log('3 stars, driving', s);
  t.check('HUD: weapon slots, car panel (km/h, gear, CONDITION, TYRES), heat line and response list in a 3-star drive',
    s.slots.length >= 4 && /KM\/H/.test(s.vehicle) && /CONDITION/.test(s.vehicle) && /TYRES/.test(s.vehicle) && s.heat.length > 0 && s.units.length > 0, s);
  await t.shot('p20-smoke.jpg');
}

// Clears the avenue x = -14..14 of traffic, so the test is about the DPD and not a fender-bender.
const CLEAR_AVENUE = `(() => { const sim = __ditbury.sim;
  for (const c of sim.traffic.drivers.slice()) if (Math.abs(c.x) < 14) { c.driver = null; sim.traffic.drivers.splice(sim.traffic.drivers.indexOf(c), 1); sim.fleet.remove(c); }
  for (const c of sim.fleet.cars.slice()) if (!c.driver && Math.abs(c.x) < 9) sim.fleet.remove(c);
  return true; })()`;

// Five stars, a cruiser 12 m behind in the outer lane on a long straight: it lines up and PITs.
async function pit(t, st) {
  // a PIT is only tried on a straight, 22 m or more from a crossing: the next one starts at z -362
  await t.eval(CAR('sedan', -1.75, -400, 0, 18));
  await t.eval(CLEAR_AVENUE);
  await t.eval(`(async () => { const g = __ditbury; const s = g.state; s.wanted.stars = 5; s.wanted.tracked = 30; s.wanted.escalate = -999;
    g.sim.roadblocks.timer = 999; // no roadblock in this one: just the PIT
    const { spawnPoliceUnit } = await import('/src/ai/police.js');
    const car = spawnPoliceUnit(g.sim.police, g.sim.fleet, { x: -5.25, z: -405 }, 0, 1e9);
    Object.assign(car, { x: -5.25, z: -405, heading: 0, vx: 0, vz: 19, forward: 19 }); car.ai.offRoute = true;
    g.sim.police.dispatch = 99; // no more units for now: one cruiser, one PIT
    return true; })()`);
  let landed = false;
  for (let i = 0; i < 12 && !landed; i++) {
    await t.eval(CLEAR_AVENUE);
    await t.eval(DRIVE_Z(-1.75, 60, '', 19)); // a steady 70 km/h chase down the avenue
    const s = await t.eval(`(() => { const g = __ditbury; const pol = g.sim.police; return { pits: pol.pitsLanded ?? 0, lead: pol.lead && pol.lead.ai.tactic, side: pol.lead && pol.lead.ai.pitSide, stage: pol.lead && pol.lead.ai.pitStage, units: pol.units.length }; })()`);
    const now = await st();
    t.log(`t+${i + 1}s`, JSON.stringify(s), now.car, now.units.join(' / '));
    if (s.pits > 0) { landed = true; t.log('PIT landed', await st()); }
    if (i === 4) await t.shot('p20-pit-chase.jpg');
  }
  await t.eval(DRIVE_Z(-1.75, 30));
  await t.shot('p20-pit.jpg');
  t.log(landed ? 'PASS: a cruiser PITted the car' : 'FAIL: no PIT in 12 s', await st());
}

// Five stars down a long avenue: a roadblock goes up ahead with its spike strip; drive into it.
async function spikes(t, st) {
  await t.eval(CAR('sedan', -1.75, -440, 0, 20));
  await t.eval(CLEAR_AVENUE);
  await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 5; s.wanted.tracked = 6; __ditbury.sim.police.dispatch = 99; return true; })()`);
  let hit = false;
  for (let i = 0; i < 14 && !hit; i++) {
    await t.eval(CLEAR_AVENUE);
    await t.eval(DRIVE_Z(-1.75, 60));
    const s = await st();
    const rb = await t.eval(`(() => __ditbury.sim.roadblocks.list.map((b) => ({ id: b.id, at: [Math.round(b.x), Math.round(b.z)], strip: b.strip && [Math.round(b.strip.x), Math.round(b.strip.z), b.strip.acrossX] })))()`);
    t.log(`t+${i + 1}s`, s.pos, s.car, JSON.stringify(rb), s.units.join(' / '));
    if (s.car?.flats > 0) hit = true;
  }
  await t.eval(DRIVE_Z(-1.75, 40));
  await t.shot('p20-spikes.jpg');
  t.log(hit ? 'PASS: spike strip burst the tyres' : 'FAIL: no tyres burst', await st());
}

// Near misses past oncoming traffic, then a handbrake slide, then the chain banks.
async function combo(t, st) {
  await t.eval(CAR('sports', 1.75, -400, 0, 30));
  // oncoming cars in the other direction's inner lane, a car's width off Andrei's lane
  await t.eval(`(() => { const g = __ditbury; const sim = g.sim;
    for (const z of [-330, -270, -210]) { const c = sim.fleet.spawn('sedan', -1.2, z, Math.PI); c.driver = 'ai'; c.vx = 0; c.vz = -12; c.forward = 12; c.ai = null; }
    return true; })()`);
  const before = (await st()).money;
  await t.eval(DRIVE_Z(1.75, 150));
  t.log('after the near misses', await st());
  await t.shot('p20-combo.jpg');
  // a handbrake slide
  await t.eval(`(() => { const g = __ditbury; for (let i = 0; i < 70; i++) { g.input.script = { forward: 1, right: true, handbrake: i < 50 }; g.steps(1, false); } g.input.script = null; g.render(); return true; })()`);
  t.log('after the slide', await st());
  await t.hold({ handbrake: true }, 220); // stop, and let the chain run out
  const after = await st();
  t.log('banked?', after);
  t.log(after.money > before ? `PASS: combo banked +$${after.money - before}` : 'FAIL: nothing banked');
}

// On foot at the flat, the next job's '!' far off: the GPS line and the distance by road.
async function gps(t, st) {
  await t.hold({}, 10);
  const s = await st();
  t.log('gps', s.gps, s.objective);
  await t.shot('p20-gps.jpg');
  t.log(/GPS \d/.test(s.gps) ? 'PASS: GPS distance shown' : 'FAIL: no GPS');
}

// The city map with five jobs done: numbered markers, the next one yellow, the GPS route, % complete.
async function map(t) {
  await t.eval(`(() => { const g = __ditbury; const s = g.state;
    s.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car', 'live-fire'];
    Object.assign(s.progress, { fares: 6, racesWon: ['harbor-loop'], exported: ['hatch', 'van', 'taxi'], posters: [1, 2, 3, 5, 8, 13, 21] });
    s.player.arsenal.owned.push('pistol', 'smg'); return true; })()`);
  await t.hold({}, 30);
  await t.eval(`(() => { __ditbury.openMap(); return true; })()`);
  const side = await t.eval(`document.querySelector('.map-side').innerText`);
  t.log(side);
  await t.shot('p20-map.jpg');
  t.log(/COMPLETE · STORY 5\/8/.test(side) ? 'PASS: map shows the story and completion' : 'FAIL: map side panel');
}

// Charles's favours on the phone: T, then 1 (a car dropped at the kerb), 2 (the drones go blind at
// three stars), 3 (a respray voucher).
async function favours(t, st) {
  const FV = `(() => { const s = __ditbury.state; const f = s.favours; const d = __ditbury.sim.drones.list;
    return { money: Math.round(s.money), dropped: !!(f && f.dropped), blindFor: f ? +(f.blindUntil - s.time).toFixed(1) : null, voucher: !!(f && f.voucher),
      dronesSee: d.filter((x) => x.sees).length, drones: d.length, phone: document.querySelector('.phone').innerText.replace(/\\n/g, ' | ') }; })()`;
  await t.eval(`(() => { const s = __ditbury.state; s.story.done = ['final-shift', 'cold-start', 'paint-job', 'ghost-car']; s.money = 2000; return true; })()`);
  await t.hold({}, 20);
  await t.hold({ 'tap:phone': 1 }, 2);
  t.log('phone up', await t.eval(FV));
  await t.shot('p20-phone-favours.jpg');
  await t.hold({ 'tap:slot1': 1 }, 2);
  const a = await t.eval(FV);
  t.log('tow truck', a);
  await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 3; s.wanted.tracked = 6; return true; })()`);
  await t.hold({}, 600); // the drones arrive and find him
  const b0 = await t.eval(FV);
  await t.hold({ 'tap:slot2': 1 }, 2);
  await t.hold({}, 60);
  const b = await t.eval(FV);
  t.log('blind spot', b0, b);
  await t.hold({ 'tap:slot3': 1 }, 2);
  const c = await t.eval(FV);
  t.log('voucher', c, (await st()).feed);
  const ok = a.dropped && a.money === 1750 && b.blindFor > 0 && b.dronesSee === 0 && c.voucher;
  t.log(ok ? 'PASS: tow truck, blind spot and voucher all work' : 'FAIL: a favour did not work');
}

// Heat memory: three stars in a car puts a DPD WANTED notice for it on the billboards; a SprayDay
// respray takes it down.
async function notice(t, st) {
  const N = `(() => { const s = __ditbury.state; const n = s.wantedNotice; return n ? n.colour + ' ' + n.model + ' ' + n.plate : null; })()`;
  await t.eval(CAR('sedan', -1.75, -300, 0, 10));
  await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 3; s.wanted.tracked = 6; s.money = 2000; return true; })()`);
  await t.hold({}, 3);
  const up = await t.eval(N);
  t.log('notice up', up, (await st()).feed);
  // the stars gone, the notice stays; then the car goes to SprayDay in Old Ditbury
  await t.eval(`(() => { const g = __ditbury; const s = g.state; s.wanted.stars = 0; s.wanted.seen = false; g.sim.standDown();
    const shop = g.sim.world.city.landmarks.sprayShops[0]; const car = s.player.car;
    Object.assign(car, { x: shop.x, z: shop.z, vx: 0, vz: 0, forward: 0 }); Object.assign(s.player, { x: shop.x, z: shop.z }); return true; })()`);
  await t.hold({}, 30);
  const still = await t.eval(N);
  await t.hold({ back: 1 }, 600); // stopped on the forecourt while the crew paints
  const down = await t.eval(N);
  t.log('after the respray', still, down, (await st()).feed);
  t.log(up && still && !down ? 'PASS: notice up at three stars, down after a respray' : 'FAIL: wanted notice');
}

// City events: each of the three, started by hand, with its blip and feed line, then cleared.
async function events(t, st) {
  await t.hold({}, 10);
  for (const id of ['pileup', 'ditcoin', 'racers']) {
    if (id === 'ditcoin') await t.eval(`(() => { const p = __ditbury.state.player; Object.assign(p, { x: 300, z: 470 }); return true; })()`);
    const r = await t.eval(`(async () => { const g = __ditbury; const { startCityEvent, endCityEvent } = await import('/src/systems/city-events.js');
      endCityEvent(g.sim); const a = startCityEvent(g.sim, '${id}');
      return a && { id: a.id, at: [Math.round(a.x), Math.round(a.z)], cars: a.cars.length, people: a.people.length }; })()`);
    await t.hold({}, 120);
    const s = await st();
    const blip = await t.eval(`(() => { const a = __ditbury.sim.cityEvents.active; return a && Math.round(Math.hypot(a.x - __ditbury.state.player.x, a.z - __ditbury.state.player.z)); })()`);
    t.log(id, r, 'blip at', blip, 'm', s.feed);
    if (id === 'pileup') {
      await t.eval(`(() => { const g = __ditbury; const a = g.sim.cityEvents.active; Object.assign(g.state.player, { x: a.x + 12, z: a.z + 12, heading: Math.atan2(-12, -12) }); g.cam.yaw = Math.atan2(-12, -12); return true; })()`);
      await t.hold({}, 20);
      await t.shot('p20-pileup.jpg');
    }
    if (!r) { t.log(`FAIL: ${id} did not start`); return; }
  }
  t.log('PASS: all three city events start, with blips and feed lines');
}

export async function run(t) {
  const st = () => t.eval(STATUS);
  await ({ smoke, pit, spikes, combo, gps, map, favours, notice, events })[PART](t, st);
}
