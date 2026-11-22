// The DPD + DitburyOS response panel under the wanted stars: every unit hunting Andrei, from the
// live police state, with its callsign, how far off it is and what it is doing right now as a
// coloured tag: red for contact (RAMMING, PIT MANOEUVRE, FIRING), yellow for a trap (BOXING IN,
// ROADBLOCK with its SPIKE STRIP), blue for eyes on him (Air One's SEARCHLIGHT, a drone's
// SPOTLIGHT), grey for the rest. With no stars but a MADDOX SECURE fight on (LIVE FIRE), the same
// panel lists the guards and where Preston is.
import { POLICE } from '../ai/police.js';
import { callsign } from '../ai/police-tactics.js';

const MAX_ROWS = 4;

// What colour each state's tag is.
const TAG = {
  RAMMING: 'red', 'PIT MANOEUVRE': 'red', FIRING: 'red', ENGAGING: 'red', 'GOING DOWN': 'red',
  'BOXING IN': 'yellow', 'CLOSING IN': 'yellow', 'SPIKE STRIP': 'yellow', HOLDING: 'yellow', 'ON FOOT': 'yellow', TAILING: 'yellow', ESCORTING: 'yellow', FLANKING: 'red',
  SEARCHLIGHT: 'blue', SPOTLIGHT: 'blue', SWEEPING: 'blue', CIRCLING: 'blue', SEARCHING: 'blue',
};
export const tagColour = (what) => TAG[what] ?? 'grey';

function cruiserState(sim, car) {
  const { state, police } = sim;
  if (car.ai.mode === 'leave') return 'RETURNING';
  if (car.ai.deployed) {
    const firing = police.officers.some((o) => o.car === car && o.mode === 'gunfight');
    return firing ? 'FIRING' : 'ON FOOT';
  }
  if (car.ai.tactic === 'pit') return 'PIT MANOEUVRE';
  if (car.ai.tactic === 'ram') return 'RAMMING';
  if (car.ai.tactic === 'box') return car.ai.alongside ? 'BOXING IN' : 'CLOSING IN';
  if (car.ai.los) return state.wanted.stars >= 3 ? 'CLOSING IN' : 'TAILING';
  return state.wanted.search ? 'SEARCHING' : 'EN ROUTE';
}

// Rows of { name, dist, what, tag }: Air One and any roadblock first, then nearest first.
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
    rows.push({ name: 'AIR ONE', dist: away(heli.x, heli.z), what, first: true });
  }
  for (const b of sim.roadblocks.list) {
    // the stinger is down until Andrei is past it
    const what = b.near ? 'ENGAGING' : b.strip ? 'SPIKE STRIP' : 'HOLDING';
    rows.push({ name: `ROADBLOCK ${b.id}`, dist: away(b.x, b.z), what, first: true });
  }
  for (const car of police.units) {
    if (!car.ai || car.ai.mode === 'roadblock') continue;
    rows.push({ name: callsign(car), dist: away(car.x, car.z), what: cruiserState(sim, car) });
  }
  for (const d of sim.drones.list) {
    if (d.mode === 'leave') continue;
    rows.push({ name: `DRONE D${d.id + 1}`, dist: away(d.x, d.z), what: d.mode === 'falling' ? 'DOWN' : d.sees ? 'SPOTLIGHT' : 'SWEEPING' });
  }
  rows.sort((a, b) => (b.first ? 1 : 0) - (a.first ? 1 : 0) || a.dist - b.dist);
  for (const r of rows) r.tag = tagColour(r.what);
  const units = rows.length;
  const code = w.stars >= 3 ? 'CODE 3' : 'CODE 2';
  const near = police.units.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < POLICE.chaseRange).length;
  return { title: 'DPD + DITBURYOS RESPONSE', rows: rows.slice(0, MAX_ROWS), footer: `${units} UNIT${units === 1 ? '' : 'S'} · ${near} CLOSE · ${code}` };
}

const MADDOX_WHERE = { keynote: 'ON STAGE', flee: 'RUNNING', boat: 'ON HIS TENDER', aboard: 'ON HIS YACHT' };

export function securityResponseView(sim) {
  const sec = sim.security;
  if (!sec.alerted || !sec.guards.length) return null;
  const p = sim.state.player;
  const away = (x, z) => Math.round(Math.hypot(x - p.x, z - p.z));
  const rows = [];
  const vip = sec.vips[0];
  if (vip) rows.push({ name: 'PRESTON MADDOX', dist: away(vip.x, vip.z), what: MADDOX_WHERE[vip.mode] ?? '', rank: 0 });
  for (const g of sec.guards) {
    const down = g.mode === 'out' || g.mode === 'knocked';
    const what = down ? 'DOWN' : g.mode === 'escort' ? 'ESCORTING' : g.duck > 0 ? 'IN COVER' : g.role === 'flank' ? 'FLANKING' : 'FIRING';
    rows.push({ name: `GUARD MS-${String(g.id).padStart(2, '0')}`, dist: away(g.x, g.z), what, rank: down ? 2 : 1 });
  }
  rows.sort((a, b) => a.rank - b.rank || a.dist - b.dist);
  for (const r of rows) r.tag = r.rank === 0 ? 'blue' : tagColour(r.what);
  const up = sim.guardsUp();
  return { title: 'MADDOX SECURE · PRIVATE SECURITY', rows: rows.slice(0, MAX_ROWS), footer: `${up} GUARD${up === 1 ? '' : 'S'} UP · PHONES JAMMED · NO DPD` };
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
        ? `<div class="units-title">${view.title}</div>${view.rows.map((r) => `<div class="unit"><b>${r.name}</b><i>${r.dist} m</i><span class="tag ${r.tag}">${r.what}</span></div>`).join('')}<div class="units-foot">${view.footer}</div>`
        : '';
      if (html === last) return;
      last = html;
      el.innerHTML = html;
      el.style.display = html ? '' : 'none';
    },
  };
}
