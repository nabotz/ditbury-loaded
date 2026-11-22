// CHARLES'S WORKSHOP: upgrades for whatever Andrei drives, fitted at the yard's workshop door and
// carried from car to car (Charles calls it "a state of mind"). Three tracks of three stages:
// ENGINE TUNE (power and top speed), ARMOUR PLATING (less crash and bullet damage) and GRIP KIT
// (grip and brakes), plus a repair for the car he drove in. The tune rides on the car he is
// driving (car.tune), which car-physics.js, vehicles.js and hit-reactions.js read.
import { emit } from '../core/game-state.js';
import { fitNewTyres, tyresLeft } from '../vehicles/tyres.js';

export const UPGRADES = [
  { id: 'engine', name: 'ENGINE TUNE', prices: [1000, 2500, 5000], per: 0.07, line: '+7% power and top speed a stage' },
  { id: 'armour', name: 'ARMOUR PLATING', prices: [800, 2000, 4000], per: 0.18, line: '-18% crash and bullet damage a stage' },
  { id: 'grip', name: 'GRIP KIT', prices: [700, 1600, 3200], per: 0.08, line: '+8% grip and braking a stage' },
];
export const WORKSHOP = { name: "CHARLES'S WORKSHOP", tag: 'Fitted while you wait · no receipts', repair: 120, stages: 3 };

export function tuneFor(upgrades) {
  return {
    power: 1 + upgrades.engine * UPGRADES[0].per,
    plating: 1 - upgrades.armour * UPGRADES[1].per,
    grip: 1 + upgrades.grip * UPGRADES[2].per,
  };
}

// The tune goes on the car Andrei is driving and comes off every other one.
export function applyTune(sim) {
  const { state, fleet } = sim;
  const p = state.player;
  const mine = p.mode === 'car' ? p.car : null;
  for (const car of fleet.cars) if (car.tune && car !== mine) car.tune = null;
  if (mine) mine.tune = tuneFor(state.progress.upgrades);
}

const stars = (n) => '■'.repeat(n) + '□'.repeat(WORKSHOP.stages - n);

export function workshopRows(state) {
  const up = state.progress.upgrades;
  const rows = UPGRADES.map((u, i) => {
    const stage = up[u.id];
    const maxed = stage >= WORKSHOP.stages;
    return { key: String(i + 1), name: `${u.name} ${stars(stage)}`, detail: maxed ? 'Fully fitted' : `Stage ${stage + 1}: ${u.line}`, price: maxed ? null : u.prices[stage], state: maxed ? 'max' : 'buy' };
  });
  const car = state.player.mode === 'car' ? state.player.car : null;
  rows.push({ key: '4', name: 'REPAIR & POLISH', detail: car ? `${car.spec.name} at ${Math.round(car.health)}% · tyres ${tyresLeft(car)}/4` : 'Drive a car in first', price: WORKSHOP.repair, state: car && (car.health < 99 || car.flats) ? 'buy' : 'max' });
  return rows;
}

export function buyUpgrade(state, index) {
  const row = workshopRows(state)[index];
  if (!row) return;
  if (row.state === 'max') { emit(state, 'shopRefused', { shop: WORKSHOP.name, reason: index === 3 ? 'Nothing to fix.' : 'That is as good as it gets, Andrei.' }); return; }
  if (state.money < row.price) { emit(state, 'shopRefused', { shop: WORKSHOP.name, reason: `Parts cost money: $${row.price.toLocaleString('en-US')}.` }); return; }
  state.money -= row.price;
  if (index === 3) { state.player.car.health = 100; fitNewTyres(state.player.car); }
  else state.progress.upgrades[UPGRADES[index].id]++;
  emit(state, 'shopBought', { shop: WORKSHOP.name, name: row.name.replace(/[■□ ]+$/, ''), price: row.price });
}
