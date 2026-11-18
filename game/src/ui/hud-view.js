// Turns the simulation into what the HUD shows this frame: the objective (the job in progress
// first, then the heat, then the next job), the wanted view, radar blips, the weapon panel, the
// subtitle and its speaker, the phone, the job card, and the feed lines for this step's events,
// all in the game's own voice.
import { wantedView } from '../systems/wanted.js';
import { WEAPONS, WEAPON_ORDER } from '../combat/weapons.js';
import { SPEAKERS } from '../story/dialogue.js';
import { phoneView } from '../story/phone.js';
import { rideView } from '../ai/robotaxis.js';
import { plateFlagged, HOT } from '../systems/hot-cars.js';
import { RESPRAY } from '../systems/respray.js';

const TARGET_NAMES = { officer: 'DPD OFFICER', ped: 'BYSTANDER', drone: 'DITBURYOS DRONE' };

export function feedForEvents(feed, events, time) {
  for (const e of events) {
    switch (e.type) {
      case 'carjack':
        feed.push('CARJACKED', e.report === 'called' ? `${e.car.spec.name} · a witness is dialling the DPD` : e.car.spec.name, 'crime', time);
        break;
      case 'enterCar':
        if (!e.jacked) feed.push('NEW RIDE', e.car.spec.name, 'info', time);
        break;
      case 'pedHit':
        if (e.byPlayer) feed.push('PEDESTRIAN DOWN', 'They will live. Their phone will not.', 'crime', time);
        break;
      case 'wantedUp':
        feed.push(`${'★'.repeat(e.stars)} WANTED`, e.reason, 'crime', time);
        break;
      case 'witnessCall':
        feed.push('WITNESS CALLED THE DPD', e.reason, 'crime', time);
        break;
      case 'heatLost':
        feed.push('HEAT LOST', 'The DPD has gone back to its doughnuts.', 'good', time);
        break;
      case 'officerHit':
        if (e.byPlayer) feed.push('OFFICER DOWN', 'That is going on your record.', 'crime', time);
        break;
      case 'personHit':
        if (!e.byPlayer || !e.killed) break;
        if (e.kind === 'officer') feed.push(e.part === 'head' ? 'OFFICER DOWN · HEADSHOT' : 'OFFICER DOWN', 'He will be fine. His pension plan less so.', 'crime', time);
        else if (e.kind === 'ped') feed.push('BYSTANDER DOWN', 'Ditbury General will send them the invoice.', 'crime', time);
        break;
      case 'pickup':
        feed.push(e.title, e.line, 'good', time);
        break;
      case 'dryFire':
        feed.push('OUT OF AMMO', 'Find rounds: pick-ups glow yellow, downed officers drop them.', 'info', time);
        break;
      case 'carWrecked':
        if (e.car.driver === 'player') feed.push('WRECKED', 'The engine has left the chat. Find another ride.', 'crime', time);
        break;
      case 'spraying':
        feed.push('SPRAYDAY AUTO PAINT', 'Hold still. The crew is on it.', 'info', time);
        break;
      case 'resprayed':
        feed.push('RESPRAYED', `${e.colour} · new plates · -$${RESPRAY.price} · heat cleared`, 'good', time);
        break;
      case 'resprayRefused':
        feed.push('SPRAYDAY: DOOR STAYS SHUT', e.reason === 'seen' ? 'Not with the DPD watching. Lose them first.' : `Cash only: $${RESPRAY.price}.`, 'crime', time);
        break;
      case 'plateMatch':
        feed.push('PLATE MATCH', 'A Glide robotaxi filmed your stolen plates and told the DPD.', 'crime', time);
        break;
      case 'hijack':
        feed.push('ROBOTAXI HIJACKED', `${e.car.spec.name} · it reported itself`, 'crime', time);
        break;
      case 'rideHailed':
        feed.push('GLIDE ROBOTAXI HAILED', 'Pulling over. Please stand by the kerb.', 'info', time);
        break;
      case 'rideStart':
        feed.push('GLIDE RIDE', `To ${e.dest}. F to get out early.`, 'info', time);
        break;
      case 'rideEnd':
        feed.push(e.arrived ? 'YOU HAVE ARRIVED' : 'RIDE ENDED', `Fare $${e.fare.toFixed(2)}. Please rate your robot.`, 'good', time);
        break;
      case 'droneDown':
        feed.push('DRONE DOWN', 'DitburyOS has filed a complaint with itself.', 'crime', time);
        break;
      default:
        break;
    }
  }
}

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
// otherwise the heat comes first, then the way to the next job, then free roam.
function pickObjective(story, wanted, p) {
  if (story.job) return story.objective;
  return wanted.objective ?? story.objective ?? freeRoamObjective(p);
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
  const name = car.spec.name.toUpperCase();
  if (!car.hot) return name;
  if (plateFlagged(car, state.time)) return `${name} · HOT: PLATES FLAGGED`;
  return `${name} · HOT IN ${Math.ceil(HOT.grace - (state.time - car.hotSince))} S`;
}

// `story` is storyView() from the mission runner: objective, marker, blip, job.
export function buildHudView(sim, cam, blips, story, fov) {
  const { state, police } = sim;
  const p = state.player;
  const w = wantedView(state.wanted);
  const cops = [];
  for (const car of police.units) cops.push({ x: car.x, z: car.z, id: car.id });
  for (const o of police.officers) if (o.mode !== 'out') cops.push({ x: o.x, z: o.z, id: 0 });
  const drones = sim.drones.list.filter((d) => d.mode === 'hunt');
  if (drones.length) w.view.response = `${'★'.repeat(w.view.stars)} ${drones.length} DitburyOS drone${drones.length > 1 ? 's' : ''} overhead`;
  if (w.view.stars && police.officers.some((o) => o.mode === 'gunfight')) w.view.response += ' · SHOTS FIRED';
  return {
    state,
    wanted: w.view,
    objective: pickObjective(story, w, p),
    subtitle: subtitleFor(state, police),
    phone: phoneView(state.phone, state.time),
    card: state.story.card,
    weapon: weaponView(state, fov),
    vehicleLine: vehicleLine(sim),
    radar: {
      x: p.x, z: p.z, yaw: cam.yaw, heading: p.heading, police: cops, drones, time: state.time,
      search: state.wanted.search, flash: state.wanted.seen, blips,
    },
  };
}
