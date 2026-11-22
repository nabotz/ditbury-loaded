// RICOCHET RICK'S stock and till: the three guns Ditbury sells (or rounds for one Andrei already
// carries) and a Kevlite vest, cash only. FIXER REP (level 4) gets Rick's 20% "friends and
// family" price. Buying a gun loads a clip and puts the rest in his pockets.
import { WEAPONS, giveWeapon } from '../combat/weapons.js';
import { hasPerk } from './progression.js';
import { emit } from '../core/game-state.js';

export const RICK_STOCK = [
  { gun: 'pistol', price: 350, rounds: 36, ammoPrice: 60, ammoRounds: 24, line: 'Never jams. Unlike the ring road.' },
  { gun: 'smg', price: 1100, rounds: 96, ammoPrice: 140, ammoRounds: 64, line: 'Sprays like a SprayDay gun. Louder.' },
  { gun: 'shotgun', price: 900, rounds: 18, ammoPrice: 90, ammoRounds: 12, line: 'For conversations at close range.' },
  { vest: true, price: 250, line: 'Kevlite vest. Armour 100. Not a fashion statement.' },
];
export const RICK = { name: "RICOCHET RICK'S", tag: 'Guns · rounds · vests · cash only', discount: 0.8, vestArmor: 100 };

const priceOf = (state, base) => Math.round(base * (hasPerk(state, 4) ? RICK.discount : 1) / 5) * 5;

// The shop's rows as the menu shows them: what pressing 1-4 would buy right now and for how much.
export function rickRows(state) {
  const p = state.player;
  const a = p.arsenal;
  return RICK_STOCK.map((item, i) => {
    if (item.vest) {
      const full = p.armor >= RICK.vestArmor;
      return { key: String(i + 1), name: 'KEVLITE VEST', detail: full ? 'Already wearing one at 100' : item.line, price: priceOf(state, item.price), state: full ? 'max' : 'buy' };
    }
    const w = WEAPONS[item.gun];
    const owned = a.owned.includes(item.gun);
    if (!owned) return { key: String(i + 1), name: w.name.toUpperCase(), detail: `${item.line} +${item.rounds} rounds`, price: priceOf(state, item.price), state: 'buy' };
    const full = a.spare[item.gun] >= w.maxSpare;
    return { key: String(i + 1), name: `${w.name.toUpperCase()} ROUNDS`, detail: full ? 'Pockets full' : `+${item.ammoRounds} rounds (you carry ${a.clip[item.gun] + a.spare[item.gun]})`, price: priceOf(state, item.ammoPrice), state: full ? 'max' : 'buy' };
  });
}

export function buyFromRick(state, index) {
  const item = RICK_STOCK[index];
  const row = rickRows(state)[index];
  if (!item || !row) return;
  if (row.state === 'max') { emit(state, 'shopRefused', { shop: RICK.name, reason: 'You cannot carry any more of that.' }); return; }
  if (state.money < row.price) { emit(state, 'shopRefused', { shop: RICK.name, reason: `Cash only, friend: that is $${row.price}.` }); return; }
  state.money -= row.price;
  const p = state.player;
  if (item.vest) p.armor = RICK.vestArmor;
  else {
    const fresh = !p.arsenal.owned.includes(item.gun);
    giveWeapon(p.arsenal, item.gun, fresh ? item.rounds : item.ammoRounds);
    if (fresh) p.arsenal.current = item.gun;
  }
  state.stats.shopSpend = (state.stats.shopSpend ?? 0) + row.price;
  emit(state, 'shopBought', { shop: RICK.name, name: row.name, price: row.price });
}
