// P8 check: title screen -> new game, autosave and safehouse save, pause menu, city map,
// settings, quit to title, continue from the save.
export const query = '?seed=1';
export async function run(t) {
  await t.eval('localStorage.clear(), true');
  await t.eval('location.reload(), true');
  await new Promise((r) => setTimeout(r, 4000));
  await t.eval('new Promise((r) => { const w = () => (window.__ditbury && window.__ditbury.ready ? r(true) : setTimeout(w, 200)); w(); })');
  const st = () => t.eval(`(() => { const g = __ditbury; const s = g.state; return { phase: s.phase, x: Math.round(s.player.x), z: Math.round(s.player.z), money: s.money, save: localStorage.getItem('ditbury-loaded/save-v1') ? 'yes' : 'no', title: document.querySelector('.title-screen').classList.contains('show'), pause: g.pause.visible, map: g.mapUi.visible }; })()`);
  const loaded = await st();
  t.log('loaded', loaded);
  t.check('title: the game opens on the title screen', loaded.phase === 'title' && loaded.title, loaded);
  await t.eval(`document.querySelector('[data-act="new"]').click(), true`);
  await new Promise((r) => setTimeout(r, 1500));
  const fresh = await st();
  t.log('new game', fresh);
  t.check('title: NEW GAME starts play', fresh.phase === 'play' && !fresh.title, fresh);
  // walk away from the door and back into the green ring
  await t.eval(`(() => { const p = __ditbury.state.player; p.z -= 6; return true; })()`);
  await new Promise((r) => setTimeout(r, 600));
  await t.eval(`(() => { const p = __ditbury.state.player; p.z += 6; __ditbury.state.money = 777; return true; })()`);
  await new Promise((r) => setTimeout(r, 800));
  const door = await st();
  const feed = await t.eval(`[...document.querySelectorAll('.feed-card b')].map((b) => b.textContent)`);
  t.log('back at the door', door, feed);
  t.check("save: walking into the ring at Andrei's flat saves", door.save === 'yes' && feed.some((f) => /SAVED/.test(f)), feed);
  await t.eval(`__ditbury.pauseGame(), true`);
  await new Promise((r) => setTimeout(r, 500));
  const paused = await st();
  t.log('paused', paused);
  t.check('pause: Esc opens the pause menu with the STATS page', paused.phase === 'paused' && paused.pause && (await t.eval(`/COMPLETE/.test(document.querySelector('.pause-menu').innerText)`)), paused);
  await t.shot('p8-pause.jpg');
  await t.eval(`document.querySelector('[data-act="map"]').click(), true`);
  await new Promise((r) => setTimeout(r, 500));
  const map = await st();
  t.log('map', map);
  t.check('map: the pause menu opens the city map', map.map, map);
  await t.shot('p8-map.jpg');
  // back from the map to the pause menu (the game's own path: resume, then pause again)
  await t.eval(`(() => { const g = __ditbury; g.mapUi.close(); g.state.phase = 'play'; g.pauseGame(); document.querySelector('.pause-menu [data-act="settings"]').click(); return true; })()`);
  await new Promise((r) => setTimeout(r, 400));
  t.check('settings: the pause menu opens SETTINGS', await t.eval(`document.querySelector('.settings-panel').classList.contains('show')`));
  await t.shot('p8-settings.jpg');
  await t.eval(`document.querySelector('.settings-panel [data-act="close"]').click(), document.querySelector('.pause-menu [data-act="quit"]').click(), true`);
  await new Promise((r) => setTimeout(r, 800));
  const quit = await st();
  t.log('quit to title', quit);
  t.check('title: QUIT goes back to the title with the save card', quit.phase === 'title' && quit.title && (await t.eval(`/SAVE FILE/.test(document.querySelector('.title-screen').innerText)`)), quit);
  await t.eval(`document.querySelector('[data-act="continue"]').click(), true`);
  await new Promise((r) => setTimeout(r, 1200));
  const back = await st();
  t.log('continued', back);
  t.check('save: CONTINUE loads the save (cash $777, at the flat)', back.phase === 'play' && back.money === 777, back);
}
