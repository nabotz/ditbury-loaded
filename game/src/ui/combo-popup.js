// The driving combo pop-up under the job box: the chain's last tricks ("NEAR MISS x2 +$120",
// "DRIFT x3 +$75"), the multiplier, the running total and a bar for the seconds left to land the
// next one; then COMBO BANKED with the cash and REP, or COMBO LOST when a crash drops it.

export function createComboPopup(root) {
  const el = document.createElement('div');
  el.className = 'hud-combo';
  root.appendChild(el);
  let last = '';
  return {
    // view: comboView() from systems/driving-combos.js, or null
    update(v) {
      const html = v
        ? `<div class="cb-lines">${v.lines.map((l) => `<div>${l}</div>`).join('')}</div>`
          + `<div class="cb-total"><b>${v.live ? `COMBO x${v.mult}` : ''}</b><span>${v.lost ? '' : `+$${v.total.toLocaleString('en-US')}`}${v.rep ? ` · +${v.rep} REP` : ''}</span></div>`
          + (v.live ? `<div class="cb-time"><i style="width:${Math.round(v.left * 100)}%"></i></div>` : '')
        : '';
      if (html === last) return;
      last = html;
      el.innerHTML = html;
      el.className = `hud-combo${v ? ' show' : ''}${v?.lost ? ' lost' : ''}${v && !v.live && !v.lost ? ' banked' : ''}`;
    },
  };
}
