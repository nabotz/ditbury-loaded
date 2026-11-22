// The weapon slot bar under the cash: the four slots on their number keys (1 FISTS, 2 BAYLINE 9,
// 3 WASP SMG, 4 BREAKER 12), each with its rounds (clip / spare), the one in Andrei's hands lit,
// the ones he has not got yet dimmed and marked LOCKED.

export function createWeaponSlots(root) {
  const el = document.createElement('div');
  el.className = 'hud-slots';
  root.appendChild(el);
  let last = '';
  return {
    // view: slotsView() in hud-view.js
    update(v) {
      const html = v.slots.map((s) => `<div class="slot${s.current ? ' on' : ''}${s.owned ? '' : ' locked'}"><i>${s.key}</i><b>${s.name}</b><span>${s.owned ? s.ammo : 'LOCKED'}</span></div>`).join('');
      if (html === last) return;
      last = html;
      el.innerHTML = html;
    },
  };
}
