// What a hit does, without a drop of blood: a flinch, a stagger away from the shot, and at zero
// health a fall onto the tarmac, where the person stays down. Bystanders scatter. Andrei's
// Kevlite vest soaks most of a hit while it lasts; his health creeps back to half when nobody
// has hit him for a while; at zero he goes down, and the FLATLINED card follows the fall.
import { emit } from '../core/game-state.js';
import { scarePeople } from '../ai/pedestrians.js';
import { panicTraffic } from '../ai/traffic.js';

export const REACTION = { flinch: 0.22, fallPush: 2.2, vestSoak: 0.7, regenDelay: 7, regenTo: 50, regenRate: 4, dyingTime: 1.6 };

// A pedestrian, an officer (or a drone, or Air One) takes `damage`. (dx, dz) is the travel of the blow; `how`
// is 'shot' or 'punch', which the crime system charges differently.
const FLYING = new Set(['drone', 'heli']);

export function hitPerson(sim, person, kind, damage, part, dx, dz, byPlayer, how = 'shot') {
  person.health -= damage;
  person.flinch = REACTION.flinch;
  const killed = person.health <= 0;
  if (killed && !FLYING.has(kind)) knockOver(person, dx, dz);
  else if (!FLYING.has(kind)) {
    person.x += dx * 0.15;
    person.z += dz * 0.15;
  }
  if (kind === 'ped' && !killed) {
    person.mode = 'flee';
    person.threat = { x: person.x - dx * 6, z: person.z - dz * 6 };
    person.timer = Math.max(person.timer ?? 0, 8);
  }
  scarePeople(sim.crowd, person.x, person.z, 28, 8);
  emit(sim.state, 'personHit', { kind, part, killed, byPlayer, how, damage, who: person, x: person.x, z: person.z });
  return killed;
}

// Down for good: a short tumble in the direction of the hit, then flat on the ground.
export function knockOver(person, dx, dz) {
  person.mode = 'knocked';
  person.out = true;
  person.vx = dx * REACTION.fallPush;
  person.vz = dz * REACTION.fallPush;
  person.vy = 1.4;
  person.heading = Math.atan2(-dx, -dz);
}

// Bullets in bodywork: the car loses health, its driver panics, and when the car Andrei sits
// in is hit, a little of it reaches him through the glass.
export function damageCar(sim, car, amount, x, z) {
  const before = car.health;
  car.health = Math.max(0, car.health - amount * (car.spec.toughness ?? 1) * (car.armour ?? 1) * (car.tune?.plating ?? 1));
  if (car.driver === 'ai' && car.ai?.kind === 'traffic') panicTraffic(sim.traffic, car.x, car.z, 6, 6);
  const p = sim.state.player;
  if (p.mode === 'car' && p.car === car) hurtPlayer(sim.state, amount * 0.3, x, z, 'Shot through the windscreen');
  if (before > 0 && car.health === 0) emit(sim.state, 'carWrecked', { car, x: car.x, z: car.z });
}

export function hurtPlayer(state, damage, fromX, fromZ, cause) {
  const p = state.player;
  if (p.dying > 0 || p.health <= 0) return;
  const soak = Math.min(p.armor, damage * REACTION.vestSoak);
  p.armor -= soak;
  p.health = Math.max(0, p.health - (damage - soak));
  p.lastHurt = state.time;
  p.hurtFrom = Math.atan2(fromX - p.x, fromZ - p.z);
  p.flinch = REACTION.flinch;
  emit(state, 'playerHurt', { damage, cause });
  if (p.health > 0) return;
  p.dying = REACTION.dyingTime;
  p.deathCause = cause;
  emit(state, 'playerDown', { cause });
}

// Per step: flinches settle, Andrei patches himself up to half health, and a fall that has run
// its course becomes the FLATLINED card.
export function stepReactions(sim, dt) {
  const { state, crowd, police } = sim;
  const p = state.player;
  for (const ped of crowd.peds) if (ped.flinch > 0) ped.flinch -= dt;
  for (const o of police.officers) if (o.flinch > 0) o.flinch -= dt;
  if (p.flinch > 0) p.flinch -= dt;
  if (p.dying > 0) {
    p.down = Math.min(1, (p.down ?? 0) + dt * 2.2);
    p.vx *= 0.9;
    p.vz *= 0.9;
    p.dying -= dt;
    if (p.dying <= 0) emit(state, 'flatlined', { cause: p.deathCause });
    return;
  }
  if (state.time - (p.lastHurt ?? -99) > REACTION.regenDelay && p.health < REACTION.regenTo) {
    p.health = Math.min(REACTION.regenTo, p.health + REACTION.regenRate * dt);
  }
}
