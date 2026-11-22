// Every vehicle in the city, cars, bikes and boats: spawning with a mesh, one physics step for all
// of them (each with the controls its driver set: the player, traffic, the police, or nobody),
// crashes into the city (or the shore) and into each other, and keeping meshes in place. Parked cars sleep until something touches them,
// and a car shot or crashed down to zero health is a wreck that only rolls.
// The meshes come from car-models.js, handed in as { build, sync } so the rules never load art.
import { CAR_CATALOG } from './car-catalog.js';
import { createCar, stepCarPhysics, collideCarWithCity, collideCars, NO_CONTROLS } from './car-physics.js';
import { stepBoatPhysics, collideBoatWithShore, BOAT_WATERLINE } from './boat-physics.js';
import { emit } from '../core/game-state.js';

export function createFleet(scene, meshes) {
  const cars = [];
  let nextId = 1;
  const fleet = {
    cars,
    spawn(type, x, z, heading, paint) {
      const spec = CAR_CATALOG[type];
      const car = createCar(nextId++, type, spec, x, z, heading, paint ?? spec.paints[0]);
      if (spec.boat) car.y = BOAT_WATERLINE; // afloat, even moored and asleep
      car.mesh = meshes.build(type, car.paint);
      scene.add(car.mesh.group);
      cars.push(car);
      return car;
    },
    remove(car) {
      const i = cars.indexOf(car);
      if (i >= 0) cars.splice(i, 1);
      scene.remove(car.mesh.group);
    },
    repaint(car, paint) {
      car.paint = paint;
      meshes.repaint(car.mesh, paint);
    },
    step(state, world, dt) {
      for (const car of cars) {
        // a wrecked car (health 0) has a dead engine: it only rolls
        const c = car.driver && car.health > 0 ? car.controls : NO_CONTROLS;
        const moving = Math.abs(car.vx) + Math.abs(car.vz) + Math.abs(car.yawRate) > 0.02;
        car.asleep = !car.driver && !moving;
        if (car.asleep) continue;
        let impact;
        if (car.spec.boat) {
          stepBoatPhysics(car, c, dt);
          impact = collideBoatWithShore(car, world.city.marina.obstacles);
        } else {
          stepCarPhysics(car, c, dt);
          impact = collideCarWithCity(car, world.collision);
        }
        if (impact > 3) hit(state, car, null, impact);
      }
      for (let i = 0; i < cars.length; i++) {
        const a = cars[i];
        for (let j = i + 1; j < cars.length; j++) {
          const b = cars[j];
          if (a.asleep && b.asleep) continue;
          const reach = (a.spec.length + b.spec.length) / 2 + 0.5;
          if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) continue;
          const impact = collideCars(a, b);
          if (impact > 2) hit(state, a, b, impact);
        }
      }
    },
    sync(time, focus) {
      for (const car of cars) {
        const far = Math.abs(car.x - focus.x) > 420 || Math.abs(car.z - focus.z) > 420;
        car.mesh.group.visible = !far;
        if (!far) meshes.sync(car, time);
      }
    },
    nearest(x, z, maxDist, filter = () => true) {
      let best = null;
      let bestD = maxDist;
      for (const car of cars) {
        const d = Math.hypot(car.x - x, car.z - z);
        if (d < bestD && filter(car)) { best = car; bestD = d; }
      }
      return best;
    },
  };
  return fleet;
}

// Crash damage. Andrei's own car is built a little tougher, and a DPD ram hurts it less still
// (arcade rules: a chase should end in a getaway or an arrest, not at the first lamp post).
// An armoured car (MADDOX SECURE's black Veloras) takes a share of that on top.
function crashDamage(car, impact, other) {
  const mine = car.driver === 'player' ? (other?.driver === 'police' ? 0.4 : 0.55) : 1;
  return impact * 1.6 * mine * (car.spec.toughness ?? 1) * (car.armour ?? 1) * (car.tune?.plating ?? 1);
}

function hit(state, a, b, impact) {
  a.health = Math.max(0, a.health - crashDamage(a, impact, b));
  if (b) b.health = Math.max(0, b.health - crashDamage(b, impact, a));
  if (state.time - a.lastHit > 0.4) {
    a.lastHit = state.time;
    emit(state, 'crash', { car: a, other: b, impact, x: a.x, z: a.z });
  }
}
