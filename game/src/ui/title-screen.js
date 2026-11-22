// The title screen: DITBURY LOADED over a slow fly-over of the city at golden hour, the menu, and
// the controls, so a new player knows how to steal their first car before they start.

export const CONTROLS = [
  ['WASD / Arrows', 'walk, drive'],
  ['Mouse', 'look around'],
  ['Shift', 'sprint'],
  ['F', 'get in, carjack, get out'],
  ['Left / right click', 'punch or shoot / aim'],
  ['1-4, Q, R', 'weapons, reload'],
  ['Q in a vehicle', 'next radio station'],
  ['E', 'shops, races, taxi duty, posters, hail a robotaxi'],
  ['T', 'phone'],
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
    <div class="title-controls"><h3>HOW TO PLAY</h3><dl></dl></div>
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
    show(saveLine) {
      cont.style.display = saveLine ? '' : 'none';
      el.querySelector('.title-save').textContent = saveLine ?? 'No save yet: start a new game.';
      el.classList.add('show');
    },
    hide() { el.classList.remove('show'); },
  };
}
