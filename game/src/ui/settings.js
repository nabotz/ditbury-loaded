// Settings: mouse sensitivity, invert look, field of view and volume, the car camera and the HUD
// size, applied live and kept in localStorage for the next visit.
import { CHASE_VIEWS } from '../render/chase-camera.js';

const FIELDS = [
  { key: 'sensitivity', label: 'Mouse sensitivity', min: 0.3, max: 2.5, step: 0.05 },
  { key: 'fov', label: 'Field of view', min: 55, max: 80, step: 1 },
  { key: 'volume', label: 'Master volume', min: 0, max: 1, step: 0.05 },
];

// Settings picked from a row of buttons, with a line saying what the choice does.
const CHOICES = [
  {
    key: 'camera', label: 'Car camera',
    options: Object.entries(CHASE_VIEWS).map(([value, v]) => ({ value, label: v.label })),
    notes: {
      standard: 'Behind and above the car, pulling back with speed.',
      near: 'Closer and lower: tight streets and alleys.',
      far: 'High and back: the road ahead and the units behind.',
      cinema: 'Low behind the bumper on a long lens: the car fills the frame.',
    },
  },
  {
    key: 'hudSize', label: 'HUD size',
    options: [{ value: 'normal', label: 'NORMAL' }, { value: 'large', label: 'LARGE' }],
    notes: {
      normal: 'Every panel and line.',
      large: 'Bigger panels for small or far screens; the essentials only.',
    },
  },
];

export function createSettingsPanel(root, settings, onChange) {
  const el = document.createElement('div');
  el.className = 'settings-panel';
  el.innerHTML = `<h2>SETTINGS</h2><div class="settings-rows"></div><div class="settings-choices"></div>
    <label class="settings-check"><input type="checkbox" data-key="invertY"> Invert vertical look</label>
    <button data-act="close">DONE</button>`;
  const rows = el.querySelector('.settings-rows');
  for (const f of FIELDS) {
    rows.insertAdjacentHTML('beforeend', `<label><span>${f.label}</span><input type="range" data-key="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}"><b></b></label>`);
  }
  const choices = el.querySelector('.settings-choices');
  for (const c of CHOICES) {
    const buttons = c.options.map((o) => `<button data-choice="${c.key}" data-value="${o.value}">${o.label}</button>`).join('');
    choices.insertAdjacentHTML('beforeend', `<div class="settings-choice"><span>${c.label}</span><div>${buttons}</div><em data-note="${c.key}"></em></div>`);
  }
  root.appendChild(el);
  let onClose = null;
  const refresh = () => {
    for (const input of el.querySelectorAll('input[type=range]')) {
      input.value = settings[input.dataset.key];
      input.nextElementSibling.textContent = Number(settings[input.dataset.key]).toFixed(input.dataset.key === 'fov' ? 0 : 2);
    }
    el.querySelector('[data-key=invertY]').checked = settings.invertY;
    for (const b of el.querySelectorAll('[data-choice]')) b.classList.toggle('on', settings[b.dataset.choice] === b.dataset.value);
    for (const c of CHOICES) el.querySelector(`[data-note=${c.key}]`).textContent = c.notes[settings[c.key]] ?? '';
  };
  el.addEventListener('input', (e) => {
    const key = e.target.dataset?.key;
    if (!key) return;
    settings[key] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
    refresh();
    onChange(settings);
  });
  el.addEventListener('click', (e) => {
    const { act, choice, value } = e.target.dataset ?? {};
    if (choice) {
      settings[choice] = value;
      refresh();
      onChange(settings);
    } else if (act === 'close') {
      el.classList.remove('show');
      onClose?.();
    }
  });
  return {
    open(closed) { onClose = closed; refresh(); el.classList.add('show'); },
    get visible() { return el.classList.contains('show'); },
  };
}
