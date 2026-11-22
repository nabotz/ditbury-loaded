// The title screen: DITBURY LOADED over a slow fly-over of the city at golden hour, the menu, the
// SAVE FILE card of the last save (story, cash, STREET REP, the share of the city done, where and
// when, the next job), and the controls, so a new player knows how to steal their first car
// before they start.
import { levelFor } from '../systems/progression.js';
import { STORY_LENGTH } from '../missions/index.js';

// card: readSaveCard() from systems/save.js
function saveCardHtml(card) {
  const lv = levelFor(card.rep);
  const pct = card.percent ?? (card.story / STORY_LENGTH) * 50;
  return `<div class="save-head"><b>SAVE FILE</b><span>${card.where} · ${card.clock}</span></div>
<div class="save-grid">
  <div><span>STORY</span><b>${card.story}/${STORY_LENGTH}</b></div>
  <div><span>CASH</span><b>$${card.money.toLocaleString('en-US')}</b></div>
  <div><span>STREET REP</span><b>${lv.level} · ${lv.name}</b></div>
  <div><span>COMPLETE</span><b>${pct.toFixed(1)}%</b></div>
</div>
<div class="save-bar"><i style="width:${pct}%"></i></div>
${card.next ? `<div class="save-next"><em>NEXT JOB</em> ${card.next}${card.district ? ` · saved in ${card.district}` : ''}</div>` : ''}`;
}

export const CONTROLS = [
  ['WASD / Arrows', 'walk, drive'],
  ['Mouse', 'look around'],
  ['Shift', 'sprint'],
  ['F', 'get in, carjack, get out'],
  ['Left / right click', 'punch or shoot / aim'],
  ['1-4, Q, R', 'weapons, reload'],
  ['Q in a vehicle', 'next radio station'],
  ['E', 'shops, races, taxi duty, posters, hail a robotaxi'],
  ['T, then 1-3', "phone, Charles's favours"],
  ['Space', 'jump, handbrake'],
  ['C', 'look back'],
  ['M', 'city map'],
  ['Esc', 'pause, settings'],
];

export function createTitleScreen(root, { onNew, onContinue, onSettings }) {
  const el = document.createElement('div');
  el.className = 'title-screen';
  el.innerHTML = `
    <div class="title-left">
      <div class="title-logo"><span class="logo-a">DITBURY</span><span class="logo-b">LOADED</span></div>
      <div class="title-tag">The city runs on AI. Andrei runs on spite.</div>
      <div class="title-menu">
        <button data-act="continue">CONTINUE</button>
        <button data-act="new">NEW GAME</button>
        <button data-act="settings">SETTINGS</button>
      </div>
      <div class="title-save"></div>
    </div>
    <div class="title-right"><div class="save-card"></div><div class="title-controls"><h3>HOW TO PLAY</h3><dl></dl></div></div>
    <div class="title-foot">Ditbury is a made-up bay city. Every person, company and coin in it is invented.</div>`;
  const dl = el.querySelector('dl');
  for (const [key, what] of CONTROLS) dl.insertAdjacentHTML('beforeend', `<dt>${key}</dt><dd>${what}</dd>`);
  root.appendChild(el);
  const cont = el.querySelector('[data-act="continue"]');
  el.addEventListener('click', (e) => {
    const act = e.target.dataset?.act;
    if (act === 'new') onNew();
    else if (act === 'continue') onContinue();
    else if (act === 'settings') onSettings();
  });
  return {
    // card: readSaveCard(), or null with no save
    show(card) {
      cont.style.display = card ? '' : 'none';
      el.querySelector('.title-save').textContent = card ? '' : 'A new game starts on the last night of Andrei\'s last shift.';
      const box = el.querySelector('.save-card');
      box.innerHTML = card ? saveCardHtml(card) : '';
      box.style.display = card ? '' : 'none';
      el.classList.add('show');
    },
    hide() { el.classList.remove('show'); },
  };
}
