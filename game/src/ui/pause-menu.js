// The pause menu: resume, the city map, settings, back to the title; beside it Andrei's record
// so far (story progress and the current job, cash, STREET REP, the side activities' counters,
// cars stolen, longest chase, nights in a cell).
import { STORY_LENGTH, missionById, nextMission } from '../missions/index.js';

function jobLine(story) {
  if (story.active) return `${missionById(story.active.id).title} (in progress)`;
  const next = nextMission(story);
  return next ? `${next.title} (next)` : 'None. Ditbury is yours.';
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
    </div>
    <div class="pause-record"><h3>ANDREI · ex-driver, rated 4.99</h3><table></table><div class="pause-save"></div></div>`;
  root.appendChild(el);
  el.addEventListener('click', (e) => {
    const act = e.target.dataset?.act;
    if (act === 'resume') onResume();
    else if (act === 'map') onMap();
    else if (act === 'settings') onSettings();
    else if (act === 'quit') onQuit();
  });
  return {
    // `rep` is repView(), `tally` activityTally(): STREET REP and the side activities' counters
    show(state, saveLine, rep, tally) {
      const s = state.stats;
      const rows = [
        ['Story', `${state.story.done.length}/${STORY_LENGTH} jobs`],
        ['Current job', jobLine(state.story)],
        ['Cash', `$${Math.floor(state.money).toLocaleString('en-US')}`],
        ['Street REP', `${rep.level} · ${rep.name}`],
        ['Human Taxi fares', `${tally.fares} (best streak ${tally.bestStreak})`],
        ['Street races won', `${tally.racesWon}/${tally.races}`],
        ['Export list', `${tally.exported}/${tally.exports} cars`],
        ['Preston posters', `${tally.posters}/${tally.postersOf} torn down`],
        ['Cars stolen', s.carsStolen],
        ['Longest chase', `${Math.round(s.bestChaseSeconds)} s`],
        ['Officers downed', s.officersDowned],
        ['Booked / flatlined', `${s.timesBooked} / ${s.timesFlatlined}`],
        ['Distance driven', `${((state.player.driveDistance ?? 0) / 1000).toFixed(1)} km`],
      ];
      el.querySelector('table').innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('');
      el.querySelector('.pause-save').textContent = saveLine;
      el.classList.add('show');
    },
    hide() { el.classList.remove('show'); },
    get visible() { return el.classList.contains('show'); },
  };
}
