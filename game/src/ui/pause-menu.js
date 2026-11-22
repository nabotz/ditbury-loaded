// The pause menu: resume, the city map, settings, back to the title; beside it Andrei's STATS
// (stats-panel.js): how much of Ditbury is done as a ring and a checklist, the job in progress or
// the next one, and his career in numbers; and where the game was last saved.
import { missionById, nextMission } from '../missions/index.js';
import { statsPanelHtml } from './stats-panel.js';

function jobLine(story) {
  if (story.active) return `NOW: ${missionById(story.active.id).title}`;
  const next = nextMission(story);
  return next ? `NEXT JOB: ${next.title} · ${next.where}` : 'ALL EIGHT JOBS DONE · DITBURY IS YOURS';
}

export function createPauseMenu(root, { onResume, onMap, onSettings, onQuit }) {
  const el = document.createElement('div');
  el.className = 'pause-menu';
  el.innerHTML = `
    <div class="pause-panel">
      <h2>PAUSED</h2>
      <button data-act="resume">RESUME</button>
      <button data-act="map">CITY MAP</button>
      <button data-act="settings">SETTINGS</button>
      <button data-act="quit">QUIT TO TITLE</button>
      <div class="pause-save"></div>
    </div>
    <div class="pause-record"><h3>STATS · ANDREI, EX-DRIVER, RATED 4.99</h3><div class="pause-job"></div><div class="pause-stats"></div></div>`;
  root.appendChild(el);
  el.addEventListener('click', (e) => {
    const act = e.target.dataset?.act;
    if (act === 'resume') onResume();
    else if (act === 'map') onMap();
    else if (act === 'settings') onSettings();
    else if (act === 'quit') onQuit();
  });
  return {
    // `rep` is repView(), `completion` completionView()
    show(state, saveLine, rep, completion) {
      el.querySelector('.pause-job').textContent = jobLine(state.story);
      el.querySelector('.pause-stats').innerHTML = statsPanelHtml(state, completion, rep);
      el.querySelector('.pause-save').textContent = saveLine;
      el.classList.add('show');
    },
    hide() { el.classList.remove('show'); },
    get visible() { return el.classList.contains('show'); },
  };
}
