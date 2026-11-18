// Turns the simulation into what the HUD shows this frame: the wanted view and objective, radar
// blips, and the feed lines for this step's events, all in the game's own voice.
import { wantedView } from '../systems/wanted.js';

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
      default:
        break;
    }
  }
}

export function freeRoamObjective(p) {
  if (p.mode === 'car') return { title: 'FREE ROAM', text: 'Cruise Ditbury. F to get out, Space to slide.' };
  return { title: 'FREE ROAM', text: 'Find a ride: walk up to any car and press F.' };
}

export function buildHudView(sim, cam, blips, objective) {
  const { state, police } = sim;
  const p = state.player;
  const w = wantedView(state.wanted);
  const cops = [];
  for (const car of police.units) cops.push({ x: car.x, z: car.z, id: car.id });
  for (const o of police.officers) cops.push({ x: o.x, z: o.z, id: 0 });
  const arrest = police.arrest > 0.15 ? `BEING CUFFED ${Math.round((police.arrest / 1.8) * 100)}% - MOVE!` : null;
  return {
    state,
    wanted: w.view,
    objective: w.objective ?? objective ?? freeRoamObjective(p),
    subtitle: arrest,
    radar: {
      x: p.x, z: p.z, yaw: cam.yaw, heading: p.heading, police: cops, time: state.time,
      search: state.wanted.search, flash: state.wanted.seen, blips,
    },
  };
}
