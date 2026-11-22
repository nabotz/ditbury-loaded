// P8 check: title screen -> new game, autosave and safehouse save, pause menu, city map,
// settings, quit to title, continue from the save.
export const query = '?seed=1';
export async function run(t) {
  await t.eval('localStorage.clear(), true');
  await t.eval('location.reload(), true');
  await new Promise((r) => setTimeout(r, 4000));
  await t.eval('new Promise((r) => { const w = () => (window.__ditbury && window.__ditbury.ready ? r(true) : setTimeout(w, 200)); w(); })');
  const st = () => t.eval(`(() => { const g = __ditbury; const s = g.state; return { phase: s.phase, x: Math.round(s.player.x), z: Math.round(s.player.z), money: s.money, save: localStorage.getItem('ditbury-loaded/save-v1') ? 'yes' : 'no', title: document.querySelector('.title-screen').classList.contains('show'), pause: g.pause.visible, map: g.mapUi.visible }; })()`);
  t.log('loaded', await st());
  await t.eval(`document.querySelector('[data-act="new"]').click(), true`);
  await new Promise((r) => setTimeout(r, 1500));
  t.log('new game', await st());
  // walk away from the door and back into the green ring
  await t.eval(`(() => { const p = __ditbury.state.player; p.z -= 6; return true; })()`);
  await new Promise((r) => setTimeout(r, 600));
  await t.eval(`(() => { const p = __ditbury.state.player; p.z += 6; __ditbury.state.money = 777; return true; })()`);
  await new Promise((r) => setTimeout(r, 800));
  t.log('back at the door', await st(), await t.eval(`[...document.querySelectorAll('.feed-card b')].map((b) => b.textContent)`));
  await t.eval(`__ditbury.pauseGame(), true`);
  await new Promise((r) => setTimeout(r, 500));
  t.log('paused', await st());
  await t.shot('p8-pause.jpg');
  await t.eval(`document.querySelector('[data-act="map"]').click(), true`);
  await new Promise((r) => setTimeout(r, 500));
  t.log('map', await st());
  await t.shot('p8-map.jpg');
  // back from the map to the pause menu (the game's own path: resume, then pause again)
  await t.eval(`(() => { const g = __ditbury; g.mapUi.close(); g.state.phase = 'play'; g.pauseGame(); document.querySelector('.pause-menu [data-act="settings"]').click(); return true; })()`);
  await new Promise((r) => setTimeout(r, 400));
  await t.shot('p8-settings.jpg');
  await t.eval(`document.querySelector('.settings-panel [data-act="close"]').click(), document.querySelector('.pause-menu [data-act="quit"]').click(), true`);
  await new Promise((r) => setTimeout(r, 800));
  t.log('quit to title', await st());
  await t.eval(`document.querySelector('[data-act="continue"]').click(), true`);
  await new Promise((r) => setTimeout(r, 1200));
  t.log('continued', await st());
}
