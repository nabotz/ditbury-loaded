// P21 feature check: the features no earlier scenario gave a verdict, one part each, so every
// feature on the list in the README has a PASS or FAIL line somewhere in the batch.
//   settings  Settings: CAR CAMERA (STANDARD, NEAR, FAR, CINEMA) and HUD SIZE (NORMAL, LARGE) with
//             defaults unchanged, applied live and kept; the sliders; LARGE shows the essentials
//   phone     T: Charles's texts on the phone, the phone opened and read, a call with its lines
//   weapons   fists knock a passer-by down; the Bayline 9, Wasp and Breaker 12 each fire from
//             their slot key and reload with R; Q steps to the next weapon
//   cars      a DPD Interceptor and a Glide robotaxi as a passenger (E to hail, F to get out)
//   heat      one star brings DPD cruisers, three bring DitburyOS drones
//   respray   SprayDay: a wanted car out of sight on the forecourt comes out a new colour, no stars
//   crowd     a gunshot on a busy pavement sends the people running
//   daynight  the clock runs, and the sun sets: daylight at noon, dark and neon at night
//   P21_PART=settings node tools/playtest.mjs tools/scenarios/p21-features.mjs
export const query = `?test&seed=${process.env.SEED ?? 1}`;
const PART = process.env.P21_PART ?? 'settings';

// Steps the game one fixed step at a time until `cond` holds (or `max` steps): the steps taken, or -1.
const UNTIL = (cond, max) => `(() => { const g = __ditbury; for (let i = 0; i < ${max}; i++) { if (${cond}) return i; g.tick(); } g.render(); return (${cond}) ? ${max} : -1; })()`;

// A car for Andrei at (x, z) heading `h`, rolling at `speed` m/s, with him at the wheel.
const CAR = (type, x, z, h, speed) => `(() => { const g = __ditbury; const p = g.state.player;
  const car = g.sim.fleet.spawn('${type}', ${x}, ${z}, ${h}); car.driver = 'player';
  car.vx = Math.sin(${h}) * ${speed}; car.vz = Math.cos(${h}) * ${speed}; car.forward = ${speed};
  Object.assign(p, { mode: 'car', car, x: car.x, z: car.z, heading: ${h} }); g.cam.yaw = ${h}; return car.id; })()`;

async function settings(t) {
  const now = () => t.eval(`(() => { const g = __ditbury; return { settings: { ...g.settings }, view: g.cam.view, large: document.getElementById('hud-root').classList.contains('hud-large'),
    stored: JSON.parse(localStorage.getItem('ditbury-loaded/settings-v1') ?? 'null') }; })()`);
  await t.eval(`localStorage.removeItem('ditbury-loaded/settings-v1'), true`);
  const first = await now();
  t.check('settings: defaults are the STANDARD car camera and the NORMAL HUD', first.settings.camera === 'standard' && first.settings.hudSize === 'normal' && first.view === 'standard' && !first.large, first);
  // the panel from the pause menu, as a player opens it
  await t.eval(`(() => { const g = __ditbury; g.pauseGame(); document.querySelector('.pause-menu [data-act="settings"]').click(); return true; })()`);
  const panel = await t.eval(`(() => { const el = document.querySelector('.settings-panel'); return { open: el.classList.contains('show'), buttons: [...el.querySelectorAll('[data-choice]')].map((b) => b.textContent), lit: [...el.querySelectorAll('[data-choice].on')].map((b) => b.textContent), note: el.querySelector('[data-note=camera]').textContent }; })()`);
  t.check('settings: the panel lists CAR CAMERA and HUD SIZE with the ones in use lit', panel.open && ['STANDARD', 'NEAR', 'FAR', 'CINEMA', 'NORMAL', 'LARGE'].every((x) => panel.buttons.includes(x)) && panel.lit.join() === 'STANDARD,NORMAL' && panel.note.length > 0, panel);
  await t.eval(`document.querySelector('[data-choice="camera"][data-value="cinema"]').click(), document.querySelector('[data-choice="hudSize"][data-value="large"]').click(), true`);
  const picked = await now();
  t.check('settings: CINEMA and LARGE apply at once and are stored', picked.view === 'cinema' && picked.large && picked.stored?.camera === 'cinema' && picked.stored?.hudSize === 'large', picked);
  // the sliders still work beside the new rows
  const sens = await t.eval(`(() => { const g = __ditbury; const before = g.cam.sensitivity; const r = document.querySelector('.settings-panel input[data-key="sensitivity"]'); r.value = 2; r.dispatchEvent(new Event('input', { bubbles: true })); return { before, after: g.cam.sensitivity }; })()`);
  t.check('settings: the mouse sensitivity slider changes the camera', sens.after > sens.before * 1.5, sens);
  await t.eval(`(() => { const r = document.querySelector('.settings-panel input[data-key="volume"]'); r.value = 0.3; r.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.settings-panel [data-act="close"]').click(); __ditbury.pause.hide?.(); __ditbury.state.phase = 'play'; __ditbury.hud.show(true); return true; })()`);
  t.check('settings: the volume slider is stored', (await now()).stored?.volume === 0.3);

  // LARGE in play: the panels a quarter bigger, the NEXT line, tally and fourth unit left out
  await t.eval(CAR('sedan', -1.75, -300, 0, 20));
  await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 3; s.wanted.tracked = 6; return true; })()`);
  await t.hold({ forward: 1 }, 240);
  const large = await t.eval(`(() => { const z = (q) => getComputedStyle(document.querySelector(q)).zoom; const shown = (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== 'none'; };
    return { zoomStatus: z('.hud-status'), zoomVehicle: z('.hud-vehicle'), tally: shown('.hud-tally'), foot: shown('.units-foot'),
      rows: [...document.querySelectorAll('.hud-units .unit')].filter((u) => getComputedStyle(u).display !== 'none').length,
      speed: document.querySelector('.veh-speed').textContent }; })()`);
  t.check('HUD LARGE: panels scaled up, essentials only (no tally, no list footer, 3 rows at most)', Number(large.zoomStatus) > 1.2 && Number(large.zoomVehicle) > 1.2 && !large.tally && !large.foot && large.rows <= 3 && /\d/.test(large.speed), large);

  // each car camera sits where its name says: CINEMA closest and lowest, FAR furthest and highest
  const rig = {};
  for (const view of ['standard', 'near', 'far', 'cinema']) {
    await t.eval(`__ditbury.useSettings({ camera: '${view}' }), true`);
    await t.hold({ forward: 1 }, 150);
    rig[view] = await t.eval(`(() => { const g = __ditbury; const c = g.state.player.car; const k = g.camera.position; return { back: +Math.hypot(k.x - c.x, k.z - c.z).toFixed(1), up: +(k.y - c.y).toFixed(1), fov: +g.camera.fov.toFixed(1) }; })()`);
  }
  t.check('car camera: CINEMA < NEAR < STANDARD < FAR in distance behind the car', rig.cinema.back < rig.near.back && rig.near.back < rig.standard.back && rig.standard.back < rig.far.back, rig);
  t.check('car camera: CINEMA rides lowest, FAR highest', rig.cinema.up < rig.standard.up && rig.far.up > rig.standard.up, rig);

  // back to the defaults the player started with, and they stay after a reload
  await t.eval(`(() => { const g = __ditbury; g.pauseGame(); document.querySelector('.pause-menu [data-act="settings"]').click();
    document.querySelector('[data-choice="camera"][data-value="standard"]').click(); document.querySelector('[data-choice="hudSize"][data-value="normal"]').click();
    document.querySelector('.settings-panel [data-act="close"]').click(); return true; })()`);
  const reset = await now();
  t.check('settings: STANDARD and NORMAL switch back and are stored', reset.view === 'standard' && !reset.large && reset.stored?.camera === 'standard' && reset.stored?.hudSize === 'normal', reset);
  await t.eval(`localStorage.setItem('ditbury-loaded/settings-v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('ditbury-loaded/settings-v1')), camera: 'far', hudSize: 'large' })), location.reload(), true`);
  await t.wait(3000);
  await t.eval(`new Promise((r) => { const w = () => (window.__ditbury && window.__ditbury.ready ? r(true) : setTimeout(w, 200)); w(); })`);
  const reloaded = await now();
  t.check('settings: kept across a reload', reloaded.view === 'far' && reloaded.large, reloaded);
  await t.eval(`localStorage.removeItem('ditbury-loaded/settings-v1'), true`);
}

async function phone(t) {
  const view = () => t.eval(`(() => { const g = __ditbury; const el = document.querySelector('.phone'); return { phone: { ...g.state.phone, texts: g.state.phone.texts.length }, shown: el && el.classList.contains('show') ? el.innerText.replace(/\\n/g, ' | ').slice(0, 160) : null,
    subtitle: document.querySelector('#hud-subtitle').style.opacity === '1' ? document.querySelector('#hud-subtitle').innerText.replace(/\\n/g, ' ') : null }; })()`);
  await t.eval(`(async () => { const m = await import('./src/story/phone.js'); const g = __ditbury; m.receiveText(g.state.phone, 'CHARLES', 'Test text: the yard is open, bring me something shiny.', g.state.time); return true; })()`);
  await t.hold({}, 10);
  const text = await view();
  t.log('text in', text);
  t.check("phone: a text from Charles raises the phone with the message, unread", /shiny/.test(text.shown || '') && text.phone.unread >= 1, text);
  await t.hold({ 'tap:phone': 1 }, 5);
  const open = await view();
  t.check('phone: T opens the phone and marks the texts read', open.phone.open && open.phone.unread === 0, open.phone);
  await t.hold({ 'tap:phone': 1 }, 5);
  t.check('phone: T again puts it away', !(await view()).phone.open);
  await t.eval(`(async () => { const m = await import('./src/story/phone.js'); const g = __ditbury; m.startCall(g.state.phone, g.state.dialogue, 'CHARLES', [['CHARLES', 'This is a test call. Say nothing, nod twice.']], g.state.time); return true; })()`);
  await t.hold({}, 150);
  const call = await view();
  t.log('call', call);
  t.check("phone: a call rings and its lines play in the dialogue box", call.phone.call?.from === 'CHARLES' && /CHARLES/.test(call.subtitle || ''), { call: call.phone.call, subtitle: call.subtitle });
}

async function weapons(t) {
  const arsenal = () => t.eval(`(() => { const a = __ditbury.state.player.arsenal; return { current: a.current, owned: [...a.owned], clip: { ...a.clip }, spare: { ...a.spare }, fired: __ditbury.state.stats.shotsFired }; })()`);
  // fists: a passer-by right in front of Andrei, then one punch
  const hit = await t.eval(`(async () => { const { addPersonAt } = await import('./src/ai/pedestrians.js'); const g = __ditbury; const p = g.state.player;
    p.heading = 0; g.cam.yaw = 0; const ped = addPersonAt(g.sim.crowd, p.x, p.z + 0.9, Math.PI, 'walk'); ped.id = 'punchbag'; const hp = ped.health;
    g.input.script = { 'tap:fire': 1 }; for (let i = 0; i < 30; i++) g.tick(); g.input.script = null; g.render();
    return { mode: ped.mode, before: hp, after: ped.health }; })()`);
  t.check('fists: a punch lands on the passer-by in front', hit.after < hit.before || ['knocked', 'down', 'flee'].includes(hit.mode), hit);
  await t.hold({}, 120);
  await t.eval(`(async () => { const w = await import('./src/combat/weapons.js'); const a = __ditbury.state.player.arsenal; w.giveWeapon(a, 'pistol', 60); w.giveWeapon(a, 'smg', 200); w.giveWeapon(a, 'shotgun', 30); const s = __ditbury.state; s.wanted.stars = 0; return true; })()`);
  for (const [slot, id, name] of [['slot2', 'pistol', 'Bayline 9'], ['slot3', 'smg', 'Wasp SMG'], ['slot4', 'shotgun', 'Breaker 12']]) {
    await t.hold({ [`tap:${slot}`]: 1 }, 30);
    const before = await arsenal();
    await t.eval(`(() => { const g = __ditbury; g.cam.pitch = 0.5; return true; })()`);
    // the Wasp fires while the trigger is held; the pistol and the shotgun once per pull
    for (let k = 0; k < 4; k++) await t.hold({ aim: 1, fire: 1, 'tap:fire': 1 }, 25);
    const after = await arsenal();
    t.check(`weapons: ${name} drawn with ${slot.slice(-1)} fires (clip and shot count move)`, after.current === id && after.clip[id] < before.clip[id] && after.fired > before.fired, { before: before.clip[id], after: after.clip[id], fired: after.fired });
    await t.hold({ 'tap:reload': 1 }, 200);
    const reloaded = await arsenal();
    t.check(`weapons: R reloads the ${name}`, reloaded.clip[id] > after.clip[id] && reloaded.spare[id] < after.spare[id], { clip: reloaded.clip[id], spare: reloaded.spare[id] });
    await t.eval(`(() => { const s = __ditbury.state; s.wanted.stars = 0; return true; })()`);
  }
  const was = (await arsenal()).current;
  await t.hold({ 'tap:nextWeapon': 1 }, 20);
  const next = (await arsenal()).current;
  t.check('weapons: Q steps to the next weapon', next !== was, { was, next });
}

async function cars(t) {
  // a DPD Interceptor at the kerb: in with F, away with W
  await t.eval(`(() => { const g = __ditbury; const p = g.state.player; const car = g.sim.fleet.spawn('police', p.x + 4, p.z - 3.7, Math.PI / 2); car.tag = 'cop'; p.x = car.x + 0.3; p.z = car.z - 2.6; return true; })()`);
  await t.hold({ 'tap:enterExit': 1 }, 45);
  await t.hold({ forward: 1 }, 150);
  const cop = await t.eval(`(() => { const p = __ditbury.state.player; return { mode: p.mode, type: p.car?.type, kmh: Math.round(Math.abs(p.car?.forward ?? 0) * 3.6) }; })()`);
  t.check('vehicles: a DPD Interceptor can be taken and driven', cop.mode === 'car' && cop.type === 'police' && cop.kmh > 30, cop);
  await t.hold({ back: 1 }, 120);
  await t.hold({ 'tap:enterExit': 1 }, 40);
  // a Glide robotaxi: one slowed down beside Andrei on the kerb, E hails it, he rides, F gets out
  const ride = await t.eval(`(() => { const g = __ditbury; const p = g.state.player; g.state.wanted.stars = 0; g.state.money = 500;
    const car = g.sim.traffic.drivers.filter((c) => c.type === 'robotaxi').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (!car) return null; const fx = Math.sin(car.heading), fz = Math.cos(car.heading); Object.assign(p, { mode: 'foot', car: null, x: car.x + fz * 3, z: car.z - fx * 3 });
    car.vx = 0; car.vz = 0; car.forward = 0; return { id: car.id }; })()`);
  await t.hold({ 'tap:interact': 1 }, 5);
  const hailed = await t.eval(UNTIL(`g.state.player.mode === 'passenger'`, 400));
  await t.hold({}, 400);
  const riding = await t.eval(`(() => { const g = __ditbury; const r = g.sim.robotaxis.ride; return { mode: g.state.player.mode, stage: r?.stage, fare: r ? +r.fare.toFixed(2) : null, hud: document.querySelector('.hud-objective')?.innerText.slice(0, 80) }; })()`);
  t.check('vehicles: E hails a Glide robotaxi and Andrei rides as a passenger', !!ride && hailed >= 0 && riding.mode === 'passenger' && riding.fare > 4, { hailed, riding });
  await t.hold({ 'tap:enterExit': 1 }, 5);
  await t.eval(UNTIL(`g.state.player.mode === 'foot'`, 600));
  const out = await t.eval(`(() => { const g = __ditbury; return { mode: g.state.player.mode, money: +g.state.money.toFixed(2) }; })()`);
  t.check('vehicles: F stops the robotaxi, Andrei gets out and pays the meter', out.mode === 'foot' && out.money < 500, out);
}

async function heat(t) {
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 1, 'Test: one star', g.state.player.x, g.state.player.z); return true; })()`);
  const units = await t.eval(UNTIL('g.sim.police.units.length > 0', 900));
  t.check('wanted 1 star: DPD cruisers are sent', units >= 0, { steps: units });
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 2, 'Test: three stars', g.state.player.x, g.state.player.z, 3); return g.state.wanted.stars; })()`);
  const drones = await t.eval(UNTIL('g.sim.drones.list.some((d) => d.mode === "hunt")', 900));
  t.check('wanted 3 stars: DitburyOS drones launch and hunt', drones >= 0, { steps: drones, stars: await t.eval('__ditbury.state.wanted.stars') });
  await t.hold({}, 5); // drawn frames, so the HUD is current
  const banner = await t.eval(`document.querySelector('#hud-response').textContent + ' | ' + document.querySelector('#hud-heat').innerText`);
  t.check('wanted: the HUD names the response and the heat state', banner.length > 6, banner);
}

async function respray(t) {
  const shop = await t.eval(`(() => { const s = __ditbury.sim.respray.shops[0]; return { x: s.x, z: s.z, name: s.name }; })()`);
  await t.eval(CAR('sedan', shop.x, shop.z, 0, 0));
  const before = await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; g.state.money = 1000; w.addWantedStar(g.state, 2, 'Test: two stars', g.state.player.x, g.state.player.z); g.state.wanted.seen = false; return { paint: g.state.player.car.paint, stars: g.state.wanted.stars }; })()`);
  // out of sight: keep the DPD from seeing him while the crew works
  await t.eval(`(() => { const g = __ditbury; for (const c of g.sim.police.units) { c.x += 400; c.z += 400; } return true; })()`);
  const done = await t.eval(UNTIL(`(() => { g.state.wanted.seen = false; return g.state.wanted.stars === 0; })()`, 600));
  const after = await t.eval(`(() => { const g = __ditbury; return { paint: g.state.player.car.paint, stars: g.state.wanted.stars, money: g.state.money }; })()`);
  t.log(shop.name, before, after);
  t.check(`respray: ${shop.name} repaints a wanted car and the stars go`, done >= 0 && after.paint !== before.paint && after.stars === 0 && after.money < 1000, { before, after });
}

async function crowd(t) {
  await t.hold({}, 60);
  const scared = await t.eval(`(async () => { const w = await import('./src/combat/weapons.js'); const { addPersonAt } = await import('./src/ai/pedestrians.js'); const g = __ditbury; const p = g.state.player;
    for (let i = 0; i < 6; i++) addPersonAt(g.sim.crowd, p.x + 4 + i, p.z + 3, 0, 'walk');
    w.giveWeapon(p.arsenal, 'pistol', 30); w.selectWeapon(p.arsenal, 'pistol'); g.cam.pitch = 0.6;
    const calm = g.sim.crowd.peds.filter((q) => q.mode === 'flee').length;
    const fired = g.state.stats.shotsFired;
    for (let k = 0; k < 3; k++) { g.input.script = { aim: 1, 'tap:fire': 1 }; for (let i = 0; i < 10; i++) g.tick(); }
    g.input.script = null; for (let i = 0; i < 30; i++) g.tick(); g.render();
    return { calm, shots: g.state.stats.shotsFired - fired, fleeing: g.sim.crowd.peds.filter((q) => q.mode === 'flee').length }; })()`);
  t.check('pedestrians: a gunshot on the pavement sends people running', scared.fleeing > scared.calm, scared);
}

async function daynight(t) {
  const light = (hour) => t.eval(`(() => { const g = __ditbury; g.state.hour = ${hour}; g.render(); g.render();
    let sun = 0; g.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) sun = o.intensity; });
    return { hour: g.state.hour, sun: +sun.toFixed(2) }; })()`);
  const noon = await light(13);
  const night = await light(23);
  t.check('day-night: bright sun at noon, dark at 23:00', noon.sun > night.sun * 2, { noon, night });
  const h0 = await t.eval('__ditbury.state.hour');
  await t.hold({}, 600);
  const h1 = await t.eval('__ditbury.state.hour');
  t.check('day-night: the clock runs during play', h1 !== h0, { h0, h1 });
}

export async function run(t) {
  await ({ settings, phone, weapons, cars, heat, respray, crowd, daynight })[PART](t);
}
