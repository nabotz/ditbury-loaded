// The district name card: entering Harborside or Sunpier Beach fades in its name and tagline,
// holds, and fades out, the way a city introduces its neighbourhoods.
import { districtAt } from '../world/districts.js';

const HOLD = 3.6;

export function createDistrictBanner(el) {
  const name = el.querySelector('.banner-name');
  const tag = el.querySelector('.banner-tag');
  let current = null;
  let shownAt = -99;
  return {
    get current() { return current; },
    update(x, z, now) {
      const d = districtAt(x, z);
      if (d !== current) {
        current = d;
        shownAt = now;
        name.textContent = d.name.toUpperCase();
        tag.textContent = d.tagline;
      }
      const age = now - shownAt;
      el.style.opacity = String(age < 0.4 ? age / 0.4 : age < HOLD ? 1 : Math.max(0, 1 - (age - HOLD) / 0.8));
      return d;
    },
  };
}
