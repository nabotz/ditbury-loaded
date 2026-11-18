// The job cards across the top of the screen: the title as a job starts ("MISSION 2 OF 8 · COLD
// START"), MISSION PASSED with the pay and the story count, MISSION FAILED with the reason in
// words. Each holds for a few seconds of play, never over a BOOKED or FLATLINED card.
import { RUNNER } from '../missions/mission-runner.js';

const LABELS = { start: '', passed: 'MISSION PASSED', failed: 'MISSION FAILED' };

export function createMissionCard(root) {
  const el = document.createElement('div');
  el.className = 'mission-card';
  el.innerHTML = '<div class="mc-label"></div><div class="mc-title"></div><div class="mc-lines"></div>';
  root.appendChild(el);
  const label = el.querySelector('.mc-label');
  const title = el.querySelector('.mc-title');
  const lines = el.querySelector('.mc-lines');
  let shown = null;
  return {
    update(card, state) {
      const age = card ? state.time - card.time : 99;
      const visible = card && state.phase === 'play' && age < RUNNER.cardSeconds;
      el.style.opacity = visible ? String(Math.min(1, (RUNNER.cardSeconds - age) * 2, age * 4 + 0.2)) : '0';
      if (!visible || shown === card) return;
      shown = card;
      el.className = `mission-card ${card.kind}`;
      label.textContent = card.kind === 'start' ? card.lines[0] : LABELS[card.kind];
      title.textContent = card.title;
      lines.replaceChildren();
      for (const line of card.kind === 'start' ? card.lines.slice(1) : card.lines) {
        const d = document.createElement('div');
        d.textContent = line;
        lines.append(d);
      }
    },
  };
}
