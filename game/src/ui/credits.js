// The credits after the ending (story/ending.js): a dark veil over the city with the lines
// rolling up from the bottom, slowly, and the last one staying put. Enter closes it and free roam
// goes on underneath.
import { CREDITS } from '../story/ending.js';

const ROLL_SPEED = 46; // pixels a second, slow enough to read each line as it passes

export function createCredits(root) {
  const el = document.createElement('div');
  el.className = 'credits';
  el.style.display = 'none';
  const roll = document.createElement('div');
  roll.className = 'credits-roll';
  for (const [kind, text] of CREDITS) {
    const line = document.createElement('div');
    line.className = `credits-${kind}`;
    line.textContent = text ?? '';
    roll.appendChild(line);
  }
  el.appendChild(roll);
  root.appendChild(el);
  return {
    // `seconds` since the credits began, or null while they are not due
    update(seconds) {
      const show = seconds !== null;
      el.style.display = show ? '' : 'none';
      if (!show) return;
      const start = window.innerHeight;
      const end = Math.max(40, window.innerHeight / 2 - roll.offsetHeight / 2);
      const y = Math.max(end, start - seconds * ROLL_SPEED);
      roll.style.transform = `translateY(${Math.round(y)}px)`;
    },
  };
}
