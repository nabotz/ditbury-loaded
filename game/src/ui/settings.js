// Settings: mouse sensitivity, invert look, field of view and volume, applied live and kept in
// localStorage for the next visit.

const FIELDS = [
  { key: 'sensitivity', label: 'Mouse sensitivity', min: 0.3, max: 2.5, step: 0.05 },
  { key: 'fov', label: 'Field of view', min: 55, max: 80, step: 1 },
  { key: 'volume', label: 'Master volume', min: 0, max: 1, step: 0.05 },
];

export function createSettingsPanel(root, settings, onChange) {
  const el = document.createElement('div');
  el.className = 'settings-panel';
  el.innerHTML = `<h2>SETTINGS</h2><div class="settings-rows"></div>
    <label class="settings-check"><input type="checkbox" data-key="invertY"> Invert vertical look</label>
    <button data-act="close">DONE</button>`;
  const rows = el.querySelector('.settings-rows');
  for (const f of FIELDS) {
    rows.insertAdjacentHTML('beforeend', `<label><span>${f.label}</span><input type="range" data-key="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}"><b></b></label>`);
  }
  root.appendChild(el);
  let onClose = null;
  const refresh = () => {
    for (const input of el.querySelectorAll('input[type=range]')) {
      input.value = settings[input.dataset.key];
      input.nextElementSibling.textContent = Number(settings[input.dataset.key]).toFixed(input.dataset.key === 'fov' ? 0 : 2);
    }
    el.querySelector('[data-key=invertY]').checked = settings.invertY;
  };
  el.addEventListener('input', (e) => {
    const key = e.target.dataset?.key;
    if (!key) return;
    settings[key] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
    refresh();
    onChange(settings);
  });
  el.addEventListener('click', (e) => {
    if (e.target.dataset?.act === 'close') { el.classList.remove('show'); onClose?.(); }
  });
  return {
    open(closed) { onClose = closed; refresh(); el.classList.add('show'); },
    get visible() { return el.classList.contains('show'); },
  };
}
