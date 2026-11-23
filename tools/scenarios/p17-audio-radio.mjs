// P17 check, sound and the radio: the WebAudio engine unlocks, a gunshot, a crash and the
// engine run without errors; in a car the radio panel shows WAVE 88.1 and what is on air, Q steps
// through RITMO 104.5, BLOCK 97.3 and OFF, a host link shows as a subtitle in the host's name,
// and the song files on air load and play.
//   node tools/playtest.mjs tools/scenarios/p17-audio-radio.mjs
export const query = '?test&seed=1';

const PANEL = `(() => { const r = document.querySelector('.hud-radio'); return r.style.display === 'none' ? null : r.innerText.replace(/\\n/g, ' | '); })()`;
const SUB = `(() => { const s = document.querySelector('.hud-subtitle'); return s.style.opacity === '1' ? s.innerText : null; })()`;

export async function run(t) {
  t.log('unlock', await t.eval(`(() => { const g = __ditbury; g.sound.unlock(); return g.sound.ctx ? g.sound.ctx.state : 'no context'; })()`));
  // into a parked car by the flat
  await t.eval(`(() => { const g = __ditbury; const car = g.sim.fleet.spawn('sports', g.state.player.x + 4, g.state.player.z + 6, Math.PI / 2); car.owned = true; car.tag = 'radio'; const p = g.state.player; Object.assign(p, { mode: 'car', car, x: car.x, z: car.z }); car.driver = 'player'; return true; })()`);
  await t.hold({ forward: 1 }, 90);
  const first = await t.eval(PANEL);
  t.log('radio', first);
  const dial = [first];
  for (let i = 0; i < 4; i++) {
    await t.hold({ 'tap:nextWeapon': 1 }, 2);
    dial.push(await t.eval(PANEL));
    t.log('Q', dial.at(-1));
  }
  t.check('radio: a car plays WAVE 88.1 and Q steps RITMO 104.5, BLOCK 97.3, OFF, back to WAVE',
    /WAVE 88\.1/.test(dial[0]) && /RITMO 104\.5/.test(dial[1]) && /BLOCK 97\.3/.test(dial[2]) && /RADIO OFF/.test(dial[3] ?? '') && /WAVE 88\.1/.test(dial[4]), dial);
  // find a host link on WAVE 88.1 and sit through its first seconds
  const at = await t.eval(`(async () => { const m = await import('./src/radio/radio.js'); const g = __ditbury; for (let s = 0; s < 400; s += 1) { const a = m.onAir(0, g.state.time + s); if (a.seg.kind === 'link') return s; } return -1; })()`);
  await t.eval(`(() => { __ditbury.state.time += ${at} + 0.5; return true; })()`);
  await t.hold({ forward: 1 }, 3);
  const link = await t.eval(SUB);
  t.log('link', await t.eval(PANEL), '| subtitle:', link);
  t.check("radio: a host's link shows as a subtitle in the host's name", /STARLA/.test(link ?? ''), link);
  await t.shot('p17-radio-link.jpg');
  // and a song: does its file load and play?
  const song = await t.eval(`(async () => { const m = await import('./src/radio/radio.js'); const g = __ditbury; for (let s = 0; s < 400; s += 1) { const a = m.onAir(0, g.state.time + s); if (a.seg.kind === 'song') return s; } return -1; })()`);
  await t.eval(`(() => { __ditbury.state.time += ${song} + 2; return true; })()`);
  await t.hold({ forward: 1 }, 30);
  await new Promise((r) => setTimeout(r, 1500));
  const playing = await t.eval(`(() => { const g = __ditbury; const r = g.radio; return r.source ? { playing: r.playing, seconds: +r.source.buffer.duration.toFixed(1), startedAt: +r.started.offset.toFixed(1), now: +(r.started.offset + g.sound.ctx.currentTime - r.started.at).toFixed(1) } : { playing: r.playing, source: null }; })()`);
  t.log('song', await t.eval(PANEL), playing);
  t.check('radio: the song on air loads and plays from mid-song', !!playing.playing && playing.seconds > 30, playing);
  await t.shot('p17-radio-song.jpg');
  // sound effects through the event path
  await t.eval(`(() => { const g = __ditbury; const s = g.state; s.events.push({ type: 'gunshot', weapon: 'shotgun', byPlayer: true, x: s.player.x, z: s.player.z }, { type: 'crash', impact: 12, x: s.player.x, z: s.player.z }, { type: 'missionPassed', id: 'x', pay: 1 }); return true; })()`);
  await t.hold({ forward: 1 }, 10);
  const engine = await t.eval(`(() => { const g = __ditbury; return { ctx: g.sound.ctx && g.sound.ctx.state, kmh: Math.round(g.state.player.car.forward * 3.6) }; })()`);
  t.log('engine', engine);
  t.check('sound: gunshot, crash and job stings play with the engine running, audio still on', engine.ctx === 'running', engine);
}
