// Andrei's arsenal: fists and three guns, each with its own rate of fire, clip, reload time,
// spread and damage. The arsenal is plain data inside the game state, so a save stores it as is
// and a BOOKED or FLATLINED card takes guns and rounds away by changing numbers.

// spread: half-angle of the cone in degrees, hip fire, standing still. falloff: metres after
// which damage starts to drop. headshot: damage multiplier for a hit above the shoulders.
export const WEAPONS = {
  fists: { id: 'fists', name: 'Fists', slot: 1, melee: true, damage: 20, interval: 0.42, reach: 1.7 },
  pistol: {
    id: 'pistol', name: 'Bayline 9', slot: 2, damage: 26, interval: 0.24, clip: 12, reload: 1.25,
    spread: 2.2, range: 75, falloff: 30, pellets: 1, headshot: 2.5, auto: false, recoil: 0.9, maxSpare: 120,
  },
  smg: {
    id: 'smg', name: 'Wasp SMG', slot: 3, damage: 14, interval: 0.075, clip: 32, reload: 1.7,
    spread: 3.4, range: 60, falloff: 22, pellets: 1, headshot: 2, auto: true, recoil: 0.42, maxSpare: 256, twoHanded: true,
  },
  shotgun: {
    id: 'shotgun', name: 'Breaker 12', slot: 4, damage: 13, interval: 0.8, clip: 6, reload: 2.3,
    spread: 7, range: 32, falloff: 10, pellets: 8, headshot: 1.5, auto: false, recoil: 2.4, maxSpare: 48, twoHanded: true,
  },
};
export const WEAPON_ORDER = ['fists', 'pistol', 'smg', 'shotgun'];
export const GUNS = ['pistol', 'smg', 'shotgun'];

export function createArsenal() {
  return {
    current: 'fists',
    owned: ['fists'],
    clip: { pistol: 0, smg: 0, shotgun: 0 },
    spare: { pistol: 0, smg: 0, shotgun: 0 },
    cooldown: 0,   // seconds until the next shot or punch
    reloading: 0,  // seconds left on a reload, 0 when not reloading
    bloom: 0,      // extra spread from recent shots, in degrees
  };
}

export const currentWeapon = (arsenal) => WEAPONS[arsenal.current];
export const holdingGun = (arsenal) => arsenal.current !== 'fists';

// A pick-up or a shop: the gun if Andrei lacks it, a full clip, the rest as spare rounds.
// Returns 'new' for a new gun, 'ammo' for rounds only, or null when he can carry no more.
export function giveWeapon(arsenal, id, rounds) {
  const w = WEAPONS[id];
  const isNew = !arsenal.owned.includes(id);
  if (!isNew && arsenal.spare[id] >= w.maxSpare) return null;
  if (isNew) {
    arsenal.owned.push(id);
    arsenal.owned.sort((a, b) => WEAPONS[a].slot - WEAPONS[b].slot);
    const load = Math.min(w.clip, rounds);
    arsenal.clip[id] = load;
    rounds -= load;
  }
  arsenal.spare[id] = Math.min(w.maxSpare, arsenal.spare[id] + rounds);
  return isNew ? 'new' : 'ammo';
}

export function selectWeapon(arsenal, id) {
  if (!arsenal.owned.includes(id) || arsenal.current === id) return false;
  arsenal.current = id;
  arsenal.reloading = 0;
  arsenal.cooldown = Math.max(arsenal.cooldown, 0.25); // raising the new gun takes a moment
  return true;
}

export function cycleWeapon(arsenal, dir) {
  const i = arsenal.owned.indexOf(arsenal.current);
  const n = arsenal.owned.length;
  return selectWeapon(arsenal, arsenal.owned[(i + dir + n) % n]);
}

export function startReload(arsenal) {
  const w = currentWeapon(arsenal);
  if (w.melee || arsenal.reloading > 0) return false;
  if (arsenal.clip[w.id] >= w.clip || arsenal.spare[w.id] <= 0) return false;
  arsenal.reloading = w.reload;
  return true;
}

// Timers for one step: the gap between shots, the reload, the bloom settling.
export function stepArsenal(arsenal, dt, steady) {
  arsenal.cooldown = Math.max(0, arsenal.cooldown - dt);
  arsenal.bloom = Math.max(0, arsenal.bloom - dt * (steady ? 6 : 3));
  if (arsenal.reloading <= 0) return false;
  arsenal.reloading -= dt;
  if (arsenal.reloading > 0) return false;
  arsenal.reloading = 0;
  const w = currentWeapon(arsenal);
  const take = Math.min(w.clip - arsenal.clip[w.id], arsenal.spare[w.id]);
  arsenal.clip[w.id] += take;
  arsenal.spare[w.id] -= take;
  return true;
}

export function readyToFire(arsenal) {
  const w = currentWeapon(arsenal);
  if (arsenal.cooldown > 0 || arsenal.reloading > 0) return false;
  return w.melee || arsenal.clip[w.id] > 0;
}

// Spends one shot: a round, the wait until the next one, and a kick of bloom.
export function spendShot(arsenal) {
  const w = currentWeapon(arsenal);
  arsenal.cooldown = w.interval;
  if (w.melee) return;
  arsenal.clip[w.id]--;
  arsenal.bloom = Math.min(w.spread * 1.5, arsenal.bloom + w.recoil);
}

// BOOKED: the DPD keeps every gun and every round. Andrei leaves with his fists.
export function confiscateGuns(arsenal) {
  const lost = arsenal.owned.filter((id) => id !== 'fists').map((id) => WEAPONS[id].name);
  Object.assign(arsenal, createArsenal());
  return lost;
}

// FLATLINED: the guns come home in a plastic bag, half the spare rounds do not.
export function loseHalfSpare(arsenal) {
  let lost = 0;
  for (const id of GUNS) {
    const half = Math.ceil(arsenal.spare[id] / 2);
    arsenal.spare[id] -= half;
    lost += half;
  }
  arsenal.reloading = 0;
  return lost;
}

export const roundsOf = (arsenal, id) => arsenal.clip[id] + arsenal.spare[id];
