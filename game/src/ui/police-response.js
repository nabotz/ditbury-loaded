// The DPD + DitburyOS response panel under the wanted stars: every unit hunting Andrei, from the
// live police state, with its callsign, how far off it is and what it is doing right now (Air One
// on the searchlight, the lead cruiser ramming, the rest boxing him in, a roadblock holding the
// crossing ahead, drones with their spotlights, officers firing from cover).
import { POLICE } from '../ai/police.js';

const MAX_ROWS = 5;

const callsign = (car) => `CRUISER 4-${(car.id * 7) % 89 + 10}`;

function cruiserState(sim, car) {
  const { state, police } = sim;
  if (car.ai.mode === 'leave') return 'RETURNING';
  if (car.ai.deployed) {
    const firing = police.officers.some((o) => o.car === car && o.mode === 'gunfight');
    return firing ? 'FIRING' : 'ON FOOT';
  }
  if (car.ai.los) {
    if (state.wanted.stars >= 3 && police.lead === car) return 'RAMMING';
    return state.wanted.stars >= 3 ? 'BOXING IN' : 'TAILING';
  }
  return state.wanted.search ? 'SEARCHING' : 'EN ROUTE';
}

// Rows of { name, dist, what, hot }: Air One and any roadblock first, then nearest first.
export function policeResponseView(sim) {
  const { state, police } = sim;
  const w = state.wanted;
  if (!w.stars) return null;
  const p = state.player;
  const away = (x, z) => Math.round(Math.hypot(x - p.x, z - p.z));
  const rows = [];
  const heli = sim.helicopter.list[0];
  if (heli) {
    const what = heli.mode === 'falling' ? 'GOING DOWN' : heli.mode === 'leave' ? 'RETURNING' : heli.sees ? 'SEARCHLIGHT' : 'CIRCLING';
    rows.push({ name: 'AIR ONE', dist: away(heli.x, heli.z), what, hot: heli.sees, first: true });
  }
  for (const b of sim.roadblocks.list) {
    rows.push({ name: `ROADBLOCK ${b.id}`, dist: away(b.x, b.z), what: b.near ? 'ENGAGING' : 'HOLDING', hot: true, first: true });
  }
  for (const car of police.units) {
    if (!car.ai || car.ai.mode === 'roadblock') continue;
    const what = cruiserState(sim, car);
    rows.push({ name: callsign(car), dist: away(car.x, car.z), what, hot: what === 'RAMMING' || what === 'FIRING' });
  }
  for (const d of sim.drones.list) {
    if (d.mode === 'leave') continue;
    rows.push({ name: `DRONE D${d.id + 1}`, dist: away(d.x, d.z), what: d.mode === 'falling' ? 'DOWN' : d.sees ? 'SPOTLIGHT' : 'SWEEPING', hot: d.sees });
  }
  rows.sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0) || a.dist - b.dist);
  const units = rows.length;
  const code = w.stars >= 3 ? 'CODE 3' : 'CODE 2';
  const near = police.units.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < POLICE.chaseRange).length;
  return { title: 'DPD + DITBURYOS RESPONSE', rows: rows.slice(0, MAX_ROWS), footer: `${units} UNIT${units === 1 ? '' : 'S'} · ${near} CLOSE · ${code}` };
}

export function createResponseList(root) {
  const el = document.createElement('div');
  el.className = 'hud-units';
  el.style.display = 'none'; // nobody is looking for him yet
  root.appendChild(el);
  let last = '';
  return {
    // view: policeResponseView(sim), or null when nobody is looking for Andrei
    update(view, hidden = false) {
      const html = view && !hidden
        ? `<div class="units-title">${view.title}</div>${view.rows.map((r) => `<div class="unit${r.hot ? ' hot' : ''}"><b>${r.name}</b><i>${r.dist} m</i><span>${r.what}</span></div>`).join('')}<div class="units-foot">${view.footer}</div>`
        : '';
      if (html === last) return;
      last = html;
      el.innerHTML = html;
      el.style.display = html ? '' : 'none';
    },
  };
}
