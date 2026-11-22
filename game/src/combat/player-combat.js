// Andrei in a fight, one step: choosing a weapon (1-4, Q, mouse wheel), reloading (R, or by
// pulling the trigger on an empty clip), aiming, and the trigger itself: a punch with fists, a
// hitscan shot (or eight pellets) with a gun. Gunfire is loud, and the simulation turns the
// 'gunshot' event into scattering crowds, panicking drivers and calls to the DPD.
import { WEAPON_ORDER, currentWeapon, selectWeapon, cycleWeapon, startReload, stepArsenal, readyToFire, spendShot } from './weapons.js';
import { updateAim, muzzle } from './aiming.js';
import { castShot, spreadDirection, damageAt, logShot } from './ballistics.js';
import { hitPerson, damageCar } from './hit-reactions.js';
import { startPunch, stepPunch } from './melee.js';
import { emit } from '../core/game-state.js';

export function stepPlayerCombat(sim, input, ray, dt) {
  const { state } = sim;
  const p = state.player;
  const a = p.arsenal;
  stepPunch(sim, p, dt);
  if (stepArsenal(a, dt, !input.held('fire'))) emit(state, 'reloaded', { weapon: a.current });
  // in a car, going down, or at a shop counter with its menu open (1-4 buy there)
  if (p.mode !== 'foot' || p.dying > 0 || sim.activities.shop) {
    p.aim.raised = false;
    return;
  }
  chooseWeapon(state, input, a);
  updateAim(sim, p, input, ray);
  const w = currentWeapon(a);
  if (input.tapped('reload') && startReload(a)) emit(state, 'reloading', { weapon: w.id });
  const trigger = w.auto ? input.held('fire') : input.tapped('fire');
  if (!trigger) return;
  if (!w.melee && a.clip[w.id] === 0) {
    if (a.reloading <= 0 && !startReload(a) && input.tapped('fire')) emit(state, 'dryFire', { weapon: w.id });
    return;
  }
  if (!readyToFire(a)) return;
  spendShot(a);
  if (w.melee) startPunch(p);
  else fireGun(sim, p, w);
}

function chooseWeapon(state, input, a) {
  const before = a.current;
  // with the phone up, the number keys call Charles's favours instead (story/phone-favours.js)
  if (!state.phone.open) for (let s = 1; s <= WEAPON_ORDER.length; s++) if (input.tapped(`slot${s}`)) selectWeapon(a, WEAPON_ORDER[s - 1]);
  if (input.tapped('nextWeapon')) cycleWeapon(a, 1);
  if (input.wheel) {
    cycleWeapon(a, Math.sign(input.wheel));
    input.wheel = 0;
  }
  if (a.current !== before) emit(state, 'weaponDrawn', { weapon: a.current });
}

function fireGun(sim, p, w) {
  const { state } = sim;
  const aim = p.aim;
  p.heading = Math.atan2(aim.x - p.x, aim.z - p.z); // he turns to the shot
  p.lastFired = state.time;
  const m = muzzle(p);
  const ox = m.x;
  const oy = m.y;
  const oz = m.z;
  let dx = aim.x - ox;
  let dy = aim.y - oy;
  let dz = aim.z - oz;
  const len = Math.hypot(dx, dy, dz) || 1;
  dx /= len; dy /= len; dz /= len;
  let landed = false;
  for (let i = 0; i < w.pellets; i++) {
    const d = spreadDirection(dx, dy, dz, aim.spread, sim.rng);
    const h = castShot(sim, ox, oy, oz, d.x, d.y, d.z, w.range, p);
    logShot(state, ox, oy, oz, h, 'player');
    if (h.kind === 'person') {
      landed = true;
      const part = h.part;
      const kind = h.group.kind;
      const target = h.ref;
      const killed = hitPerson(sim, target, kind, damageAt(w, h.t, part), part, d.x, d.z, true);
      p.lastHit = { time: state.time, part, killed, kind };
      if (part === 'head') state.stats.headshots = (state.stats.headshots ?? 0) + 1;
    } else if (h.kind === 'car') {
      damageCar(sim, h.car, w.damage * 0.3, ox, oz);
    }
  }
  state.stats.shotsFired = (state.stats.shotsFired ?? 0) + 1;
  if (landed) state.stats.shotsHit = (state.stats.shotsHit ?? 0) + 1; // a shot that hit someone, for accuracy
  emit(state, 'gunshot', { x: p.x, z: p.z, weapon: w.id, byPlayer: true });
}
