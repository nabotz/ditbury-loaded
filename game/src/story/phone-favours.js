// Charles's favours, on Andrei's phone: with the phone up (T), the number keys call one in.
// - TOW TRUCK: Charles has a clean car dropped at the nearest kerb, keys in, plates legal ($250).
// - DITBURYOS BLIND SPOT: Charles still has a backdoor into the drones' firmware (he wrote it before
//   HYPERFLOP let him go): every drone loses Andrei for ten seconds. From GHOST CAR (he reads the
//   Ghost's hard drive) until KILL SWITCH (after it, there are no drones).
// - SPRAY VOUCHER: Charles squares the next SprayDay respray with the crew: it is on him.
// Each has a cooldown, shown on the phone; a favour that is not ready, or not unlocked, says why.
import { emit } from '../core/game-state.js';
import { receiveText } from './phone.js';
import { nearestNode, exitsFrom, laneRun } from '../world/road-network.js';
import { ditburyOffline } from '../systems/ditburyos.js';

export const FAVOURS = [
  { id: 'tow', key: 1, name: 'TOW TRUCK', line: 'A clean car at the kerb, keys in', price: 250, cooldown: 120, after: 'cold-start' },
  { id: 'blind', key: 2, name: 'DITBURYOS BLIND SPOT', line: 'Every drone loses you for 10 s', price: 0, cooldown: 90, after: 'ghost-car', seconds: 10 },
  { id: 'voucher', key: 3, name: 'SPRAY VOUCHER', line: 'Your next respray is on Charles', price: 0, cooldown: 300, after: 'paint-job' },
];

export function createFavours() {
  return { ready: { tow: 0, blind: 0, voucher: 0 }, blindUntil: -1, voucher: false, dropped: null };
}

// Why a favour cannot be called right now, or null when it can.
function refusal(sim, f) {
  const { state } = sim;
  const fv = state.favours;
  if (!state.story.done.includes(f.after)) return 'Charles is not set up for that yet.';
  if (f.id === 'blind' && ditburyOffline(state.story)) return 'There are no drones left to blind.';
  if (f.id === 'voucher' && fv.voucher) return 'You have a voucher already.';
  if (state.time < fv.ready[f.id]) return `Give him ${Math.ceil(fv.ready[f.id] - state.time)} s.`;
  if (state.money < f.price) return `That is $${f.price}, Andrei.`;
  return null;
}

// A kerb spot on the street nearest Andrei, 25 m or more away, with nothing parked on it.
function kerbNear(sim, p) {
  const { k, m } = nearestNode(p.x, p.z);
  for (const dir of exitsFrom(k, m)) {
    const run = laneRun(k, m, dir, 1);
    for (const t of [0.3, 0.5, 0.7]) {
      const x = run.from.x + (run.to.x - run.from.x) * t;
      const z = run.from.z + (run.to.z - run.from.z) * t;
      if (Math.hypot(x - p.x, z - p.z) < 25 || sim.fleet.nearest(x, z, 9)) continue;
      return { x, z, heading: Math.atan2(dir.x, dir.z) };
    }
  }
  return null;
}

function callFavour(sim, f) {
  const { state } = sim;
  const fv = state.favours;
  const why = refusal(sim, f);
  if (why) { emit(state, 'favourRefused', { name: f.name, why }); return; }
  if (f.id === 'tow') {
    const spot = kerbNear(sim, state.player);
    if (!spot) { emit(state, 'favourRefused', { name: f.name, why: 'No kerb free round here. Move a block.' }); return; }
    const car = sim.fleet.spawn('sports', spot.x, spot.z, spot.heading, '#2b6fd6');
    Object.assign(car, { persistent: true, owned: true });
    fv.dropped = { car, until: state.time + 60 };
    receiveText(state.phone, 'CHARLES', `Blue Vortex GT, ${Math.round(Math.hypot(spot.x - state.player.x, spot.z - state.player.z))} m from you. Keys in. Bring it back in one piece. Or don't.`, state.time);
  } else if (f.id === 'blind') {
    fv.blindUntil = state.time + f.seconds;
    receiveText(state.phone, 'CHARLES', 'Backdoor open. The drones think you are a shopping trolley. Ten seconds.', state.time);
  } else {
    fv.voucher = true;
    receiveText(state.phone, 'CHARLES', 'Talked to the SprayDay crew. Next respray is on me. They owe me a gearbox.', state.time);
  }
  state.money -= f.price;
  fv.ready[f.id] = state.time + f.cooldown;
  emit(state, 'favour', { id: f.id, name: f.name, price: f.price });
}

// One step: with the phone up, a number key calls a favour in.
export function stepFavours(sim, input) {
  const { state } = sim;
  state.favours ??= createFavours();
  const fv = state.favours;
  if (fv.dropped && (state.time > fv.dropped.until || state.player.car === fv.dropped.car)) fv.dropped = null;
  if (!state.phone.open || state.phase !== 'play') return;
  for (const f of FAVOURS) if (input.tapped(`slot${f.key}`)) callFavour(sim, f);
}

// DitburyOS drones are blind to Andrei while the backdoor is open.
export const dronesBlind = (state) => !!state.favours && state.time < state.favours.blindUntil;

// What the phone shows under the texts: each favour with its key, price and how long until ready.
export function favoursView(sim) {
  const { state } = sim;
  const fv = state.favours ?? createFavours();
  return FAVOURS.map((f) => {
    const why = refusal(sim, f);
    const wait = Math.ceil(fv.ready[f.id] - state.time);
    return { key: f.key, name: f.name, line: f.line, price: f.price, state: !why ? 'READY' : wait > 0 ? `${wait} S` : 'LOCKED' };
  });
}
