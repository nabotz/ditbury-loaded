// Turns the simulation into what the HUD shows this frame: the objective (the job in progress
// first, then the heat, then the next job), the wanted view, radar blips, the weapon panel, the
// subtitle and its speaker, the phone and the job card. The feed's lines are in feed-lines.js.
import { wantedView } from '../systems/wanted.js';
import { WEAPONS, WEAPON_ORDER } from '../combat/weapons.js';
import { SPEAKERS } from '../story/dialogue.js';
import { phoneView } from '../story/phone.js';
import { rideView } from '../ai/robotaxis.js';
import { plateFlagged } from '../systems/hot-cars.js';
import { policeResponseView, securityResponseView } from './police-response.js';
import { ditburyOffline } from '../systems/ditburyos.js';
import { repView } from '../systems/progression.js';
import { activityTally } from '../activities/index.js';

const TARGET_NAMES = { officer: 'DPD OFFICER', ped: 'BYSTANDER', drone: 'DITBURYOS DRONE', heli: 'DPD AIR ONE', guard: 'MADDOX SECURE', vip: 'PRESTON MADDOX' };

export function freeRoamObjective(p) {
  if (p.mode === 'car') return { title: 'FREE ROAM', text: 'Cruise Ditbury. F to get out, Space to slide.' };
  return { title: 'FREE ROAM', text: 'Find a ride: walk up to any car and press F.' };
}

// What the weapon panel and crosshair show. `fov` is the camera's vertical field of view, so the
// crosshair's gap is the true spread on screen.
export function weaponView(state, fov) {
  const p = state.player;
  const a = p.arsenal;
  const w = WEAPONS[a.current];
  const aim = p.aim;
  const clip = w.melee ? 0 : a.clip[w.id];
  const spare = w.melee ? 0 : a.spare[w.id];
  let status;
  let warn = false;
  if (w.melee) status = 'FISTS · LEFT CLICK TO PUNCH';
  else if (a.reloading > 0) { status = `RELOADING ${Math.round((1 - a.reloading / w.reload) * 100)}%`; warn = true; }
  else if (clip === 0 && spare === 0) { status = 'OUT OF AMMO'; warn = true; }
  else status = `${aim.mode} · SPREAD ${aim.spread.toFixed(1)}°`;
  const focal = window.innerHeight / 2 / Math.tan((fov * Math.PI) / 360);
  const hit = p.lastHit;
  return {
    show: p.mode === 'foot' && !(p.dying > 0),
    name: w.name.toUpperCase(),
    melee: !!w.melee,
    clip,
    spare,
    status,
    warn,
    raised: aim.raised,
    spreadPx: Math.tan((aim.spread * Math.PI) / 180) * focal,
    locked: aim.target ? `LOCKED · ${TARGET_NAMES[aim.kind] ?? 'TARGET'}` : null,
    slots: WEAPON_ORDER.filter((id) => a.owned.includes(id)).map((id) => `${WEAPONS[id].slot} ${id === a.current ? '▶' : ''}${WEAPONS[id].name.toUpperCase()}`).join('   '),
    hitAge: hit ? state.time - hit.time : 99,
    headshot: hit?.part === 'head',
    hitText: hit ? (hit.part === 'head' ? 'HEADSHOT' : hit.killed ? 'DOWN' : '') : '',
    hurtAge: state.time - p.lastHurt,
  };
}

// The objective box: a job in progress speaks for itself (its stages say when to lose the heat);
// then a side activity under way (a fare, a race, a car for the export list), then the heat, then
// the way to the next job, then free roam.
function pickObjective(story, wanted, p, activity) {
  if (story.job) return story.objective;
  if (activity.panel && activity.objective) return activity.objective;
  return wanted.objective ?? activity.objective ?? story.objective ?? freeRoamObjective(p);
}

function subtitleFor(state, police) {
  if (police.arrest > 0.15) return { who: 'DPD', colour: SPEAKERS.DPD, text: `BEING CUFFED ${Math.round((police.arrest / 1.8) * 100)}% - MOVE!` };
  const line = state.dialogue.line;
  return line ? { who: line.who, colour: SPEAKERS[line.who] ?? '#fff', text: line.text } : null;
}

// The line under the speedometer: the car's name, whether its plates are hot, or a ride's meter.
function vehicleLine(sim) {
  const { state } = sim;
  const p = state.player;
  if (p.mode === 'passenger') return rideView(sim.robotaxis)?.line ?? '';
  if (p.mode !== 'car') return '';
  const car = p.car;
  const name = car.spec.name.toUpperCase() + (car.armour ? ' · ARMOURED' : '');
  if (!car.hot) return name;
  if (plateFlagged(car, state.time)) return `${name} · HOT: PLATES FLAGGED`;
  return `${name} · REPORTED IN ${Math.ceil(car.hotAt - state.time)} S`;
}

// `story` is storyView() from the mission runner: objective, marker, blip, job; `activity` is
// activityView() from activities/index.js.
export function buildHudView(sim, cam, blips, story, fov, activity) {
  const { state, police } = sim;
  const p = state.player;
  const w = wantedView(state.wanted);
  const cops = [];
  for (const car of police.units) cops.push({ x: car.x, z: car.z, id: car.id });
  for (const o of police.officers) if (o.mode !== 'out') cops.push({ x: o.x, z: o.z, id: 0 });
  // MADDOX SECURE in a fight shows on the radar like officers do
  if (sim.security.alerted) for (const g of sim.security.guards) if (g.mode === 'gunfight') cops.push({ x: g.x, z: g.z, id: 0 });
  const drones = sim.drones.list.filter((d) => d.mode === 'hunt');
  const heli = sim.helicopter.list[0];
  if (heli && heli.mode === 'hunt') w.view.response = `${'★'.repeat(w.view.stars)} DPD Air One overhead`;
  else if (sim.roadblocks.list.length) w.view.response = `${'★'.repeat(w.view.stars)} Roadblock ahead`;
  else if (drones.length) w.view.response = `${'★'.repeat(w.view.stars)} ${drones.length} DitburyOS drone${drones.length > 1 ? 's' : ''} overhead`;
  else if (w.view.stars >= 3 && ditburyOffline(state.story)) w.view.response = `${'★'.repeat(w.view.stars)} DPD only: DitburyOS is down`;
  if (w.view.stars && police.officers.some((o) => o.mode === 'gunfight')) w.view.response += ' · SHOTS FIRED';
  for (const b of sim.roadblocks.list) cops.push({ x: b.x, z: b.z, id: -1 });
  return {
    state,
    wanted: w.view,
    response: policeResponseView(sim) ?? securityResponseView(sim),
    objective: pickObjective(story, w, p, activity),
    activity: {
      rep: repView(state),
      tally: activityTally(state, sim.activities.posters.list.length),
      panel: story.job ? null : activity.panel,
      countdown: activity.countdown,
      shop: activity.shop,
    },
    subtitle: subtitleFor(state, police),
    phone: phoneView(state.phone, state.time),
    card: state.story.card,
    weapon: weaponView(state, fov),
    vehicleLine: vehicleLine(sim),
    radar: {
      x: p.x, z: p.z, yaw: cam.yaw, heading: p.heading, police: cops, drones, time: state.time,
      helicopter: heli && heli.mode !== 'falling' ? { x: heli.x, z: heli.z } : null,
      search: state.wanted.search, flash: state.wanted.seen, blips,
    },
  };
}
