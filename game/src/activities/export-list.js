// CHARLES'S EXPORT LIST: eight models a buyer overseas wants, one of each, delivered to the
// workshop door in his Harborside yard with no stars on the car. He pays by the model, less for
// dents, strips the car for the container and texts the next line of the list. All eight earns
// the buyer's bonus. Getting into a car on the list says so on the feed.
import { emit } from '../core/game-state.js';
import { receiveText } from '../story/phone.js';
import { addRep, REP_FOR } from '../systems/progression.js';
import { CAR_CATALOG } from '../vehicles/car-catalog.js';

export const EXPORT_LIST = [
  { type: 'sedan', pay: 500, note: 'Velora Pendant. Every uncle overseas wants one.' },
  { type: 'hatch', pay: 450, note: 'Kiwi Hatch. Small, green, sells like hot bread.' },
  { type: 'sports', pay: 1400, note: 'Vortex GT. The buyer wants it fast and unscratched.' },
  { type: 'van', pay: 700, note: 'Bramble Haulmate. Somebody\'s bakery van. Sorry, somebody.' },
  { type: 'truck', pay: 800, note: 'Ox Haul 900. Not mine. Mine has a dent shaped like a goat.' },
  { type: 'taxi', pay: 650, note: 'A DitCab. The yellow is worth more abroad.' },
  { type: 'bike', pay: 600, note: 'Zipline 600. Courier bikes, the buyer has a delivery app.' },
  { type: 'police', pay: 2000, note: 'A DPD Interceptor. Yes, really. Lose them first.' },
];
export const EXPORT = { dropRadius: 6.5, stopSpeed: 2, bonus: 5000, minCondition: 0.5 };

export function createExportList(towYard, fleet) {
  // Charles's own truck lives in the yard: it is not for sale
  for (const car of fleet.cars) if (Math.hypot(car.x - towYard.x, car.z - (towYard.z + 41)) < 40 && car.type === 'truck') car.charles = true;
  return { drop: towYard.garage, served: null };
}

export const wanted = (state, car) => !!car && EXPORT_LIST.some((e) => e.type === car.type) && !state.progress.exported.includes(car.type) && !car.owned && !car.charles;

function deliver(sim, car) {
  const { state } = sim;
  const item = EXPORT_LIST.find((e) => e.type === car.type);
  const condition = Math.max(EXPORT.minCondition, car.health / 100);
  const pay = Math.round(item.pay * condition / 10) * 10;
  sim.leaveCar();
  sim.fleet.remove(car);
  state.money += pay;
  state.progress.exported.push(car.type);
  const done = state.progress.exported.length;
  addRep(state, REP_FOR.export, 'export');
  emit(state, 'exported', { name: car.spec.name, pay, condition: Math.round(condition * 100), done, of: EXPORT_LIST.length });
  const left = EXPORT_LIST.filter((e) => !state.progress.exported.includes(e.type));
  if (!left.length) {
    state.money += EXPORT.bonus;
    addRep(state, REP_FOR.exportListDone, 'export list');
    emit(state, 'exportListDone', { bonus: EXPORT.bonus });
    receiveText(state.phone, 'CHARLES', `All eight! The buyer sent a bonus: $${EXPORT.bonus.toLocaleString('en-US')}. And a fruit basket. I do not trust the fruit.`, state.time);
  } else {
    receiveText(state.phone, 'CHARLES', `Got it. Still on the list: ${left.map((e) => CAR_CATALOG[e.type].name).join(', ')}.`, state.time);
  }
}

export function stepExportList(sim) {
  const { state } = sim;
  const ex = sim.activities.exports;
  const p = state.player;
  for (const e of state.events) {
    if (e.type !== 'enterCar' || !wanted(state, e.car) || !state.story.done.length || state.story.active) continue;
    const item = EXPORT_LIST.find((it) => it.type === e.car.type);
    emit(state, 'exportSpotted', { name: e.car.spec.name, pay: item.pay, done: state.progress.exported.length, of: EXPORT_LIST.length });
    if (!state.progress.hints.includes('export')) {
      state.progress.hints.push('export');
      receiveText(state.phone, 'CHARLES', `That ${e.car.spec.name} is on my export list. ${item.note} Bring it to my workshop door, no stars.`, state.time);
    }
  }
  const at = p.mode === 'car' && Math.hypot(p.x - ex.drop.x, p.z - ex.drop.z) < EXPORT.dropRadius;
  if (!at) { ex.served = null; return; }
  const car = p.car;
  if (!wanted(state, car) || ex.served === car || state.story.active || Math.abs(car.forward) > EXPORT.stopSpeed) return;
  ex.served = car;
  if (state.wanted.stars) emit(state, 'exportRefused', { reason: 'hot' });
  else deliver(sim, car);
}

// The list as the pause menu and phone show it: each model, ticked or not.
export function exportListView(state) {
  return EXPORT_LIST.map((e) => ({ name: CAR_CATALOG[e.type].name, pay: e.pay, done: state.progress.exported.includes(e.type) }));
}
