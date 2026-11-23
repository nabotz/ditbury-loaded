// P9 check: pick up the Bayline 9 and the Wasp SMG, start a gunfight with the DPD at two and then
// three stars, return fire with a camera-aimed SMG, die and wake up at Ditbury General with half
// the spare rounds, then get BOOKED with fists out and lose the guns.
//   node tools/playtest.mjs tools/scenarios/p9-gunfight.mjs
export const query = '?test&seed=2';

const STATUS = `(() => { const g = __ditbury; const s = g.state; const p = s.player; const a = p.arsenal; const pol = g.sim.police;
  const modes = {}; for (const o of pol.officers) modes[o.mode] = (modes[o.mode] ?? 0) + 1;
  return { phase: s.phase, stars: s.wanted.stars, hp: Math.round(p.health), armor: Math.round(p.armor), weapon: a.current, owned: a.owned.join(','),
    clip: a.clip[a.current], spare: a.spare[a.current], units: pol.units.length, officers: modes, downed: s.stats.officersDowned,
    heads: s.stats.headshots, shots: s.stats.shotsFired, pos: [Math.round(p.x), Math.round(p.z)], hud: document.querySelector('.wpn-mode').textContent,
    response: document.querySelector('#hud-response').textContent }; })()`;

// Runs `steps` steps in the page; each step turns the camera to the nearest fighting officer and
// holds aim and fire, the way a player would with the mouse.
const FIGHT = (steps, fire) => `(() => { const g = __ditbury; const p = g.state.player;
  for (let i = 0; i < ${steps}; i++) {
    let best = null; let bd = 60;
    for (const o of g.sim.police.officers) { if (o.mode !== 'gunfight' && o.mode !== 'chase') continue; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = o; } }
    if (best && ${fire}) { g.cam.yaw = Math.atan2(best.x - p.x, best.z - p.z); g.cam.pitch = 0.18 - Math.atan2(0.3, bd); g.input.script = { aim: 1, fire: 1 }; }
    else g.input.script = {};
    g.steps(1);
  }
  g.input.script = null; return true; })()`;

export async function run(t) {
  const st = () => t.eval(STATUS);
  // walk onto the Bayline 9 by Andrei's flat, then the Wasp SMG in Charles's yard
  await t.eval(`(() => { const g = __ditbury; const it = g.sim.pickups.items.find((i) => i.kind === 'pistol'); g.state.player.x = it.x - 0.4; g.state.player.z = it.z; return true; })()`);
  await t.hold({}, 10);
  t.log('picked up pistol', await st(), await t.eval(`[...document.querySelectorAll('.feed-card b')].map((b) => b.textContent)`));
  await t.eval(`(() => { const g = __ditbury; const it = g.sim.pickups.items.find((i) => i.kind === 'smg'); g.state.player.x = it.x - 0.4; g.state.player.z = it.z; return true; })()`);
  await t.hold({}, 10);
  await t.hold({ 'tap:slot2': 1 }, 20);
  const drawn = await st();
  t.log('pistol drawn', drawn);
  t.check('weapons: walking over the Bayline 9 and the Wasp picks them up; 2 draws the pistol', /pistol/.test(drawn.owned) && /smg/.test(drawn.owned) && drawn.weapon === 'pistol', drawn);
  // move to an open street crossing and fire into the air: shots fired in public
  await t.eval(`(() => { const p = __ditbury.state.player; p.x = 1.75 + 10; p.z = 120; return true; })()`);
  // someone on the pavement to hear it: a shot nobody hears within 40 m is no crime
  await t.eval(`(async () => { const { addPersonAt } = await import('./src/ai/pedestrians.js'); const g = __ditbury; addPersonAt(g.sim.crowd, 1.75 + 22, 124, 0, 'walk'); return true; })()`);
  await t.hold({}, 30);
  await t.eval(`(() => { const g = __ditbury; g.cam.pitch = -0.4; return true; })()`);
  await t.hold({ 'tap:fire': 1 }, 4);
  await t.hold({}, 600);
  const fired = await st();
  t.log('after a shot in the street (10 s)', fired);
  // a witness phones it in seven times in ten (systems/crimes.js), so the star itself is a dice roll
  const logged = await t.eval(`__ditbury.state.wanted.lastCrime.gunfire !== undefined`);
  t.check('crimes: a shot fired in the street is logged as SHOTS FIRED IN PUBLIC', fired.shots >= 1 && logged, { stars: fired.stars, logged });
  await t.shot('p9-shots-fired.jpg');
  // two stars, gun out: the DPD stops at pistol range and opens fire
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 2, 'Shots fired in public', g.state.player.x, g.state.player.z); return true; })()`);
  await t.hold({ 'tap:slot3': 1 }, 2);
  let gunfight = false;
  for (let k = 0; k < 6; k++) {
    await t.eval(FIGHT(120, false));
    const s = await st();
    t.log(`2 stars, standing with the SMG, t+${(k + 1) * 2}s`, s);
    if (s.officers.gunfight) { gunfight = true; break; }
  }
  await t.shot('p9-under-fire.jpg');
  const before = (await st()).shots;
  for (let k = 0; k < 8; k++) {
    await t.eval(FIGHT(90, true));
    const s = await st();
    if (s.officers.gunfight) gunfight = true;
    t.log(`returning fire t+${(k + 1) * 1.5}s`, s);
    if (k === 1) await t.shot('p9-returning-fire.jpg');
    if (s.phase !== 'play') break;
  }
  t.check('police gunfight: with a gun out at two stars, DPD officers get out and open fire', gunfight);
  t.check('weapons: the Wasp SMG fires aimed bursts back (aim + fire)', (await st()).shots > before + 5);
  t.log('shots logged', await t.eval(`(() => { const s = __ditbury.state.shots; return s.map((x) => x.by + ':' + x.kind).join(' '); })()`));
  // three stars: they keep shooting even after Andrei puts the gun away
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; if (g.state.phase === 'play') w.addWantedStar(g.state, 3 - g.state.wanted.stars, 'Shooting at the DPD', g.state.player.x, g.state.player.z, 3); return true; })()`);
  await t.hold({ 'tap:slot1': 1 }, 2);
  for (let k = 0; k < 15; k++) {
    await t.eval(FIGHT(120, false));
    const s = await st();
    t.log(`3 stars, fists out, standing t+${(k + 1) * 2}s`, s);
    if (s.phase === 'result') { await t.shot('p9-flatlined.jpg'); break; }
  }
  const wasted = await t.eval(`[document.querySelector('.result-title').textContent, ...[...document.querySelectorAll('.result-details li')].map((l) => l.textContent)]`);
  t.log('card', wasted);
  t.check('WASTED: shot down by the DPD ends in the FLATLINED card', /FLATLINED/.test(wasted[0]), wasted);
  await t.hold({}, 320);
  const hospital = await st();
  t.log('after the card', hospital);
  t.check('WASTED: Andrei wakes up at Ditbury General with full health and no stars', hospital.phase === 'play' && hospital.hp >= 90 && hospital.stars === 0, hospital);
  // BOOKED: two stars with fists out means handcuffs, and the guns stay at the precinct
  await t.eval(`(async () => { const w = await import('./src/systems/wanted.js'); const g = __ditbury; w.addWantedStar(g.state, 2, 'Assault', g.state.player.x, g.state.player.z); return true; })()`);
  // from Ditbury General the nearest units are a long drive away: wait for them
  for (let k = 0; k < 25; k++) {
    await t.hold({}, 120);
    const s = await st();
    t.log(`2 stars, fists, waiting t+${(k + 1) * 2}s`, s);
    if (s.phase === 'result') break;
  }
  const booked = await t.eval(`[document.querySelector('.result-title').textContent, ...[...document.querySelectorAll('.result-details li')].map((l) => l.textContent)]`);
  t.log('card', booked);
  t.check('BUSTED: two stars with fists out ends in the BOOKED card', /BOOKED/.test(booked[0]), booked);
  await t.hold({}, 320);
  const released = await st();
  t.log('released', released);
  t.check('BUSTED: released from the precinct with the guns taken', released.phase === 'play' && released.owned === 'fists', released);
}
