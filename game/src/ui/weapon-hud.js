// The weapon panel and crosshair. Bottom right on foot: the gun's name, rounds in the clip and in
// the pocket, and the aim state in words ("AIMED · SPREAD 1.0°", "RELOADING 60%", "OUT OF
// AMMO"), with the owned weapons on their number keys. In the middle: a crosshair whose gap is
// the real spread, red and labelled when soft-locked; a hit marker that says HEADSHOT; and a red
// edge when Andrei is hit.

const HTML = `
<div class="wpn-panel"><div class="wpn-name"></div><div class="wpn-ammo"><b></b><span></span></div><div class="wpn-mode"></div><div class="wpn-slots"></div></div>
<div class="crosshair"><i class="ch-t"></i><i class="ch-b"></i><i class="ch-l"></i><i class="ch-r"></i><div class="ch-lock"></div></div>
<div class="hitmarker"><div class="hm-x">✕</div><div class="hm-text"></div></div>
<div class="hurt-edge"></div>`;

export function createWeaponHud(root) {
  const el = document.createElement('div');
  el.className = 'hud-weapon';
  el.innerHTML = HTML;
  root.appendChild(el);
  const q = (s) => el.querySelector(s);
  const parts = {
    panel: q('.wpn-panel'), name: q('.wpn-name'), clip: q('.wpn-ammo b'), spare: q('.wpn-ammo span'), mode: q('.wpn-mode'),
    slots: q('.wpn-slots'), cross: q('.crosshair'), lock: q('.ch-lock'), ticks: [q('.ch-t'), q('.ch-b'), q('.ch-l'), q('.ch-r')],
    hit: q('.hitmarker'), hitText: q('.hm-text'), hurt: q('.hurt-edge'),
  };
  const last = {};
  const set = (key, node, prop, value) => {
    if (last[key] === value) return;
    last[key] = value;
    if (prop === 'text') node.textContent = value;
    else if (prop === 'class') node.className = value;
    else node.style[prop] = value;
  };
  return {
    // view: see weaponView() in hud-view.js
    update(v) {
      set('panel', parts.panel, 'opacity', v.show ? '1' : '0');
      set('name', parts.name, 'text', v.name);
      set('clip', parts.clip, 'text', v.melee ? '' : String(v.clip));
      set('spare', parts.spare, 'text', v.melee ? '' : `/ ${v.spare}`);
      set('mode', parts.mode, 'text', v.status);
      set('modeClass', parts.mode, 'class', `wpn-mode ${v.warn ? 'warn' : ''}`);
      set('slots', parts.slots, 'text', v.slots);
      const cross = v.show && !v.melee;
      set('cross', parts.cross, 'opacity', cross ? '1' : '0');
      set('crossClass', parts.cross, 'class', `crosshair${v.locked ? ' locked' : ''}${v.raised ? ' raised' : ''}`);
      const gap = `${Math.round(6 + v.spreadPx)}px`;
      if (last.gap !== gap) {
        last.gap = gap;
        parts.ticks[0].style.transform = `translate(-50%, calc(-100% - ${gap}))`;
        parts.ticks[1].style.transform = `translate(-50%, ${gap})`;
        parts.ticks[2].style.transform = `translate(calc(-100% - ${gap}), -50%)`;
        parts.ticks[3].style.transform = `translate(${gap}, -50%)`;
      }
      set('lock', parts.lock, 'text', v.locked ?? '');
      const hitOn = v.hitAge < 0.35;
      set('hit', parts.hit, 'opacity', hitOn ? String(1 - v.hitAge / 0.35) : '0');
      set('hitClass', parts.hit, 'class', `hitmarker${v.headshot ? ' head' : ''}`);
      set('hitText', parts.hitText, 'text', v.hitText);
      set('hurt', parts.hurt, 'opacity', v.hurtAge < 0.6 ? String(0.9 * (1 - v.hurtAge / 0.6)) : '0');
    },
  };
}
