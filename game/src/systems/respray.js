// SprayDay Auto Paint, in Old Ditbury and on Sunpier Beach: drive onto the forecourt, stop, and for
// $150 the car rolls back out a new colour with new plates, off the hot list and with the heat
// gone. The crew will not open the door while a cruiser or a drone is watching, and they take
// cash only.
import { clearWanted } from './wanted.js';
import { emit } from '../core/game-state.js';
import { hasPerk } from './progression.js';
import { fitNewTyres } from '../vehicles/tyres.js';

export const RESPRAY = {
  price: 150, reach: 5, seconds: 2.5,
  colours: [
    ['Sunset Coral', '#ff7a5c'], ['Lagoon Teal', '#1fb5a8'], ['Mango Gold', '#ffb627'], ['Midnight Plum', '#4b2a6b'],
    ['Seafoam', '#9fe2bf'], ['Flamingo', '#ff8fb1'], ['Cloud White', '#f2f2f2'], ['Graphite', '#3a3f47'],
  ],
};

// HUSTLER REP (level 2) and SprayDay knows your face: $50 off.
// $150, $100 with REP 2, nothing with Charles's SPRAY VOUCHER (story/phone-favours.js)
export const resprayPrice = (state) => (state.favours?.voucher ? 0 : RESPRAY.price - (hasPerk(state, 2) ? 50 : 0));

export function createRespray(shops) {
  return { shops, job: null, served: null, next: 0 };
}

// The shop whose forecourt Andrei's car is stopped on, if any.
function shopAt(respray, p) {
  if (p.mode !== 'car') return null;
  return respray.shops.find((s) => Math.hypot(p.x - s.x, p.z - s.z) < RESPRAY.reach) ?? null;
}

export function stepRespray(sim, dt) {
  const { state, fleet } = sim;
  const r = sim.respray;
  const p = state.player;
  if (r.job) {
    // the car sits in the booth with the engine off while the crew works
    Object.assign(r.job.car.controls, { throttle: 0, brake: 1, handbrake: true });
    r.job.left -= dt;
    if (r.job.left > 0) return;
    const [name, hex] = RESPRAY.colours[r.next++ % RESPRAY.colours.length];
    fleet.repaint(r.job.car, hex);
    r.job.car.hot = false;
    fitNewTyres(r.job.car); // the crew swaps any flats while the paint dries
    const price = resprayPrice(state);
    state.money -= price;
    if (state.favours) state.favours.voucher = false; // a voucher is good for one
    clearWanted(state, false);
    emit(state, 'resprayed', { shop: r.job.shop.name, colour: name, car: r.job.car, price });
    r.job = null;
    return;
  }
  // one answer per visit: stop on the forecourt, and leave it to ask again
  const shop = shopAt(r, p);
  if (!shop) { r.served = null; return; }
  if (r.served === shop || Math.abs(p.car.forward) > 1.5) return;
  r.served = shop;
  if (state.wanted.stars > 0 && state.wanted.seen) emit(state, 'resprayRefused', { reason: 'seen' });
  else if (state.money < resprayPrice(state)) emit(state, 'resprayRefused', { reason: 'cash', price: resprayPrice(state) });
  else {
    r.job = { shop, car: p.car, left: RESPRAY.seconds };
    emit(state, 'spraying', { shop: shop.name });
  }
}
