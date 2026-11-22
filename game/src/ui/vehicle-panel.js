// The car panel, bottom right in any vehicle: the model's name and its status (HOT: PLATES
// FLAGGED, ARMOURED, a ride's meter), the speed in big numbers with the gear beside it ("G4"),
// CONDITION with a bar that runs from green through amber to red as the car falls apart, and the
// tyres (TYRES 2/4 in red once a DPD spike strip has had them).

const HTML = `<div class="veh-head"><span class="veh-name"></span><span class="veh-tag"></span></div>
<div class="veh-speed"><b>0</b><span>KM/H</span><em class="veh-gear">N</em></div>
<div class="veh-row"><span class="veh-cond"></span><span class="veh-tyres"></span></div>
<div class="bar bar-damage"><i></i></div>`;

const conditionColour = (pct) => (pct > 60 ? '#5dff8a' : pct > 30 ? '#ffc94d' : '#ff4d5e');

export function createVehiclePanel(root) {
  const el = document.createElement('div');
  el.className = 'hud-vehicle';
  el.innerHTML = HTML;
  root.appendChild(el);
  const q = (s) => el.querySelector(s);
  const parts = { name: q('.veh-name'), tag: q('.veh-tag'), speed: q('.veh-speed b'), gear: q('.veh-gear'), cond: q('.veh-cond'), tyres: q('.veh-tyres'), bar: q('.bar-damage i') };
  const last = {};
  const set = (key, fn, value) => {
    if (last[key] === value) return;
    last[key] = value;
    fn(value);
  };
  return {
    // view: vehicleView() in hud-view.js, or null on foot
    update(v) {
      set('show', (x) => { el.style.opacity = x; }, v ? '1' : '0');
      if (!v) return;
      set('name', (x) => { parts.name.textContent = x; }, v.name);
      set('tag', (x) => { parts.tag.textContent = x; }, v.tag);
      set('tagHot', (x) => { parts.tag.className = `veh-tag${x ? ' hot' : ''}`; }, v.tagHot);
      set('speed', (x) => { parts.speed.textContent = x; }, String(v.speed));
      set('gear', (x) => { parts.gear.textContent = x; }, v.gear);
      set('cond', (x) => { parts.cond.textContent = x; }, `CONDITION ${v.condition}%`);
      set('condColour', (x) => { parts.cond.style.color = x; parts.bar.style.background = x; }, conditionColour(v.condition));
      set('bar', (x) => { parts.bar.style.width = x; }, `${v.condition}%`);
      set('tyres', (x) => { parts.tyres.textContent = x; }, v.tyres);
      set('tyresHot', (x) => { parts.tyres.className = `veh-tyres${x ? ' hot' : ''}`; }, v.flats > 0);
    },
  };
}
