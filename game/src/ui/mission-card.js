// The job cards across the top of the screen: the title as a job starts ("MISSION 2 OF 8 · COLD
// START"); MISSION PASSED with the pay, the story count, a grid of the job's numbers (time,
// accuracy, takedowns, distance, the most heat, the best combo, REP, cash) and a strip naming the
// next job; MISSION FAILED with the reason in words. Each holds for a few seconds of play, never
// over a BOOKED or FLATLINED card.
import { RUNNER } from '../missions/mission-runner.js';

const LABELS = { start: '', passed: 'MISSION PASSED', failed: 'MISSION FAILED' };

export function createMissionCard(root) {
  const el = document.createElement('div');
  el.className = 'mission-card';
  el.innerHTML = '<div class="mc-label"></div><div class="mc-title"></div><div class="mc-lines"></div><div class="mc-stats"></div><div class="mc-next"></div>';
  root.appendChild(el);
  const label = el.querySelector('.mc-label');
  const title = el.querySelector('.mc-title');
  const lines = el.querySelector('.mc-lines');
  const stats = el.querySelector('.mc-stats');
  const next = el.querySelector('.mc-next');
  let shown = null;
  return {
    update(card, state) {
      const age = card ? state.time - card.time : 99;
      const hold = card?.kind === 'passed' ? RUNNER.passedSeconds : RUNNER.cardSeconds;
      const visible = card && state.phase === 'play' && age < hold;
      el.style.opacity = visible ? String(Math.min(1, (hold - age) * 2, age * 4 + 0.2)) : '0';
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
      stats.innerHTML = card.stats ? card.stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('') : '';
      next.innerHTML = card.next ? `<em>${card.next.label}</em><b>${card.next.title}</b><span>${card.next.line}</span>` : '';
    },
  };
}
