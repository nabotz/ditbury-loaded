// The WANTED banner: for a few seconds after the heat goes up, a big WANTED with the stars across
// the top of the screen, the charge that did it, and what the DPD sends at that level ("★★★★
// LOCKDOWN · Roadblocks on main streets"). It fades out on its own.
import { WANTED_LEVELS } from '../systems/wanted.js';

export const BANNER_SECONDS = 2.8;

export function createWantedBanner(root) {
  const el = document.createElement('div');
  el.className = 'hud-wanted';
  el.innerHTML = '<div class="wb-title">WANTED <span class="wb-stars"></span></div><div class="wb-level"></div><div class="wb-reason"></div>';
  root.appendChild(el);
  const stars = el.querySelector('.wb-stars');
  const level = el.querySelector('.wb-level');
  const reason = el.querySelector('.wb-reason');
  let shown = null;
  return {
    // banner: { stars, reason, at } from the last 'wantedUp' event, or null
    update(banner, time) {
      const age = banner ? time - banner.at : 99;
      const on = age < BANNER_SECONDS;
      el.style.opacity = on ? String(Math.min(1, age * 6, (BANNER_SECONDS - age) * 2.5)) : '0';
      if (!on || shown === banner) return;
      shown = banner;
      const lv = WANTED_LEVELS[banner.stars];
      stars.innerHTML = '★'.repeat(banner.stars) + `<s>${'★'.repeat(5 - banner.stars)}</s>`;
      level.textContent = `${lv.label.toUpperCase()} · ${lv.response}`;
      reason.textContent = banner.reason ?? '';
    },
  };
}
