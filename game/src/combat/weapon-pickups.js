// Guns, rounds and vests lying around Ditbury. Walking over one picks it up; the fixed ones come
// back a minute and a half later. A downed DPD officer drops his Bayline 9's rounds, which stay
// on the ground for a while. Pick-ups are plain data; render/weapon-models.js draws them.
import { giveWeapon, WEAPONS } from './weapons.js';
import { emit } from '../core/game-state.js';

export const PICKUP = { reach: 1.5, respawn: 90, dropLife: 45, vestArmor: 100 };

// The fixed spots, placed from the city's landmarks.
export function createPickups(landmarks) {
  const { safehouse, towYard, hyperflop } = landmarks;
  const list = [
    { kind: 'pistol', rounds: 36, x: safehouse.x + 9, z: safehouse.z, where: "behind the bins at Andrei's flat" },
    { kind: 'smg', rounds: 96, x: towYard.gate.x - 28, z: towYard.gate.z + 12, where: "in Charles's yard" },
    { kind: 'shotgun', rounds: 18, x: -185, z: 532, where: 'on the Harborside docks' },
    { kind: 'armor', rounds: 0, x: hyperflop.x + 20, z: hyperflop.z - 34, where: 'at the foot of HYPERFLOP Tower' },
  ];
  return { items: list.map((it) => ({ ...it, taken: false, back: 0, drop: false, life: 0 })) };
}

export function dropRounds(pickups, x, z, kind, rounds) {
  pickups.items.push({ kind, rounds, x, z, where: 'dropped', taken: false, back: 0, drop: true, life: PICKUP.dropLife });
}

export function stepPickups(pickups, state, dt) {
  const p = state.player;
  for (let i = pickups.items.length - 1; i >= 0; i--) {
    const it = pickups.items[i];
    if (it.drop) {
      it.life -= dt;
      if (it.life <= 0 || it.taken) { pickups.items.splice(i, 1); continue; }
    }
    if (it.taken) {
      it.back -= dt;
      if (it.back <= 0) it.taken = false;
      continue;
    }
    if (p.mode !== 'foot' || p.dying > 0 || Math.hypot(p.x - it.x, p.z - it.z) > PICKUP.reach) continue;
    if (collect(it, p, state)) {
      it.taken = true;
      it.back = PICKUP.respawn;
    }
  }
}

function collect(it, p, state) {
  if (it.kind === 'armor') {
    if (p.armor >= PICKUP.vestArmor) return false;
    p.armor = PICKUP.vestArmor;
    emit(state, 'pickup', { title: 'KEVLITE VEST', line: 'Armour 100. Stops most of a bullet, none of the jokes.' });
    return true;
  }
  const got = giveWeapon(p.arsenal, it.kind, it.rounds);
  if (!got) return false;
  const w = WEAPONS[it.kind];
  emit(state, 'pickup', { title: got === 'new' ? w.name.toUpperCase() : `${w.name.toUpperCase()} ROUNDS`, line: got === 'new' ? `+${it.rounds} rounds · press ${w.slot} to draw it` : `+${it.rounds} rounds` });
  return true;
}
