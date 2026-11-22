// Turns the simulation into what the HUD shows this frame: the objective (the job in progress
// first, then the heat, then the next job) with its stage and NEXT line, the wanted view with the
// heat line (IN SIGHT, SEARCHING) and the WANTED banner, the response list, radar blips and the GPS
// route, the weapon slot bar and the on-foot weapon panel, the car panel (speed, gear, condition,
// tyres), the dialogue box with the speaker's role, the driving combo, the phone and the job card.
// The feed's lines are in feed-lines.js.
import { wantedView, HEAT } from '../systems/wanted.js';
import { WEAPONS, WEAPON_ORDER } from '../combat/weapons.js';
import { SPEAKERS, SPEAKER_ROLES } from '../story/dialogue.js';
import { phoneView } from '../story/phone.js';
import { favoursView } from '../story/phone-favours.js';
import { rideView } from '../ai/robotaxis.js';
import { callsign } from '../ai/police-tactics.js';
import { plateFlagged } from '../systems/hot-cars.js';
import { policeResponseView, securityResponseView } from './police-response.js';
import { ditburyOffline } from '../systems/ditburyos.js';
import { repView } from '../systems/progression.js';
import { comboView } from '../systems/driving-combos.js';
import { activityTally } from '../activities/index.js';
import { kmh } from '../vehicles/car-catalog.js';
import { gearLabel } from '../vehicles/gearbox.js';
import { tyresLeft } from '../vehicles/tyres.js';
import { createGps } from './gps-route.js';

const TARGET_NAMES = { officer: 'DPD OFFICER', ped: 'BYSTANDER', drone: 'DITBURYOS DRONE', heli: 'DPD AIR ONE', guard: 'MADDOX SECURE', vip: 'PRESTON MADDOX' };
const GPS_COLOURS = { story: '#ffe14d', activity: '#7dffb2' };
const gps = createGps();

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
    hitAge: hit ? state.time - hit.time : 99,
    headshot: hit?.part === 'head',
    hitText: hit ? (hit.part === 'head' ? 'HEADSHOT' : hit.killed ? 'DOWN' : '') : '',
    hurtAge: state.time - p.lastHurt,
  };
}

// The slot bar: every weapon on its number key, with rounds, the current one lit, the rest LOCKED.
export function slotsView(state) {
  const a = state.player.arsenal;
  return {
    slots: WEAPON_ORDER.map((id) => {
      const w = WEAPONS[id];
      return { key: w.slot, name: w.name.toUpperCase(), owned: a.owned.includes(id), current: a.current === id, ammo: w.melee ? '∞' : `${a.clip[id]}/${a.spare[id]}` };
    }),
  };
}

// The car panel: name and status, speed, gear, condition, tyres.
function vehicleView(sim) {
  const { state } = sim;
  const p = state.player;
  const car = p.mode === 'car' || p.mode === 'passenger' ? p.car : null;
  if (!car) return null;
  const tuned = car.tune && (car.tune.power > 1 || car.tune.grip > 1);
  let tag = car.armour ? 'ARMOURED' : tuned ? "TUNED AT CHARLES'S" : 'CLEAN PLATES';
  let tagHot = false;
  if (p.mode === 'passenger') tag = rideView(sim.robotaxis)?.line ?? '';
  else if (car.owned) tag = 'HUMAN TAXI · YOUR CAB';
  else if (car.hot) {
    tagHot = true;
    tag = plateFlagged(car, state.time) ? 'HOT · PLATES FLAGGED' : `HOT · REPORTED IN ${Math.ceil(car.hotAt - state.time)} S`;
  }
  return {
    name: car.spec.name.toUpperCase(), tag, tagHot,
    speed: kmh(car.forward), gear: gearLabel(car),
    condition: Math.round(Math.max(0, Math.min(100, car.health))),
    tyres: car.spec.boat ? 'HULL' : `TYRES ${tyresLeft(car)}/4`, flats: car.flats ?? 0,
  };
}

// The heat line under the stars: who has eyes on Andrei, or how the search is going.
function heatView(sim) {
  const { state, police } = sim;
  const w = state.wanted;
  if (!w.stars) return null;
  if (w.seen) {
    const heli = sim.helicopter.list[0];
    if (heli?.sees) return { state: 'IN SIGHT', text: 'Air One has you in the light', hot: true };
    const drone = sim.drones.list.find((d) => d.sees && d.mode === 'hunt');
    if (drone) return { state: 'IN SIGHT', text: `DitburyOS drone D${drone.id + 1} is filming you`, hot: true };
    const cruiser = police.units.find((c) => c.ai?.los && c.ai.mode === 'pursuit');
    if (cruiser) return { state: 'IN SIGHT', text: `${callsign(cruiser)} has eyes on you`, hot: true };
    if (w.tracked > 0) return { state: 'TRACKED', text: 'Dispatch has your last position', hot: true };
    return { state: 'IN SIGHT', text: 'Officers on foot have you', hot: true };
  }
  if (w.search) return { state: 'SEARCHING', text: `Out of the zone, unseen: ${w.evade.toFixed(0)}/${HEAT.evadeTime(w.stars).toFixed(0)} s`, hot: false };
  return { state: 'LOST SIGHT', text: 'They are still looking', hot: false };
}

// The objective box: a job in progress speaks for itself (its stages say when to lose the heat);
// then a side activity under way (a fare, a race, a car for the export list), then the heat, then
// the way to the next job, then free roam.
function pickObjective(story, wanted, p, activity) {
  if (story.job) return story.objective;
  if (activity.panel && activity.objective) return activity.objective;
  return wanted.objective ?? activity.objective ?? story.objective ?? freeRoamObjective(p);
}

// The line in the dialogue box: whoever is talking, who they are, and whether it is a phone call
// (hands-free through the car's speakers when Andrei is at the wheel).
function dialogueFor(state, police, seated) {
  if (police.arrest > 0.15) return { who: 'DPD', colour: SPEAKERS.DPD, role: 'OFFICER ON THE SCENE', text: `BEING CUFFED ${Math.round((police.arrest / 1.8) * 100)}% - MOVE!` };
  const line = state.dialogue.line;
  if (!line) return null;
  const call = state.phone.call && line.who !== 'ANDREI';
  return { who: line.who, colour: SPEAKERS[line.who] ?? '#fff', role: SPEAKER_ROLES[line.who] ?? '', text: line.text, phone: call ? (seated ? 'HANDS-FREE CALL' : 'ON THE PHONE') : null };
}

// The phone screen: a call in a vehicle goes through the car's speakers, so the phone stays down
// (and out of the way of the response list); held up, it lists Charles's favours too.
function phoneFor(sim, seated) {
  const { state } = sim;
  const view = phoneView(state.phone, state.time);
  if (view.mode === 'call' && seated) return { mode: 'hidden', unread: view.unread ?? 0 };
  if (view.mode === 'texts' && state.phone.open) view.favours = favoursView(sim);
  return view;
}

// The response line under the stars: the biggest thing hunting him, and gunfire.
function responseLine(sim, w) {
  const { state, police } = sim;
  if (!w.view.stars) return '';
  const drones = sim.drones.list.filter((d) => d.mode === 'hunt');
  const heli = sim.helicopter.list[0];
  let line = w.view.response;
  if (heli && heli.mode === 'hunt') line = 'DPD Air One overhead';
  else if (sim.roadblocks.list.length) line = sim.roadblocks.list.some((b) => b.strip) ? 'Roadblock and spike strip ahead' : 'Roadblock ahead';
  else if (drones.length) line = `${drones.length} DitburyOS drone${drones.length > 1 ? 's' : ''} overhead`;
  else if (w.view.stars >= 3 && ditburyOffline(state.story)) line = 'DPD only: DitburyOS is down';
  if (police.officers.some((o) => o.mode === 'gunfight')) line += ' · SHOTS FIRED';
  return line;
}

// `story` is storyView() from the mission runner: objective, marker, blip, job; `activity` is
// activityView() from activities/index.js.
export function buildHudView(sim, cam, blips, story, fov, activity) {
  const { state, police } = sim;
  const p = state.player;
  const seated = p.mode === 'car' || p.mode === 'passenger';
  const w = wantedView(state.wanted);
  w.view.response = responseLine(sim, w);
  const cops = [];
  for (const car of police.units) cops.push({ x: car.x, z: car.z, id: car.id });
  for (const o of police.officers) if (o.mode !== 'out') cops.push({ x: o.x, z: o.z, id: 0 });
  // MADDOX SECURE in a fight shows on the radar like officers do
  if (sim.security.alerted) for (const g of sim.security.guards) if (g.mode === 'gunfight') cops.push({ x: g.x, z: g.z, id: 0 });
  for (const b of sim.roadblocks.list) cops.push({ x: b.x, z: b.z, id: -1 });
  const drones = sim.drones.list.filter((d) => d.mode === 'hunt');
  const heli = sim.helicopter.list[0];
  // the GPS: to the job's marker, else to a side activity's
  const actMarker = !story.job && activity.marker;
  const goal = story.marker ?? (actMarker || null);
  const route = gps.update(p, goal, story.marker ? GPS_COLOURS.story : GPS_COLOURS.activity);
  return {
    state,
    wanted: w.view,
    heat: heatView(sim),
    banner: state.wanted.raised ?? null,
    response: policeResponseView(sim) ?? securityResponseView(sim),
    objective: pickObjective(story, w, p, activity),
    activity: {
      rep: repView(state),
      tally: activityTally(state, sim.activities.posters.list.length),
      panel: story.job ? null : activity.panel,
      countdown: activity.countdown,
      shop: activity.shop,
    },
    subtitle: dialogueFor(state, police, seated),
    phone: phoneFor(sim, seated),
    card: state.story.card,
    weapon: weaponView(state, fov),
    slots: slotsView(state),
    vehicle: vehicleView(sim),
    combo: comboView(state),
    route,
    radar: {
      x: p.x, z: p.z, yaw: cam.yaw, heading: p.heading, police: cops, drones, time: state.time,
      helicopter: heli && heli.mode !== 'falling' ? { x: heli.x, z: heli.z } : null,
      search: state.wanted.search, flash: state.wanted.seen, blips, route,
    },
  };
}
