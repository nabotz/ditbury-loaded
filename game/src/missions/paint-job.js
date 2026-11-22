// Mission 3, PAINT JOB: a client's car sits in the DPD impound lot at Precinct 4. Drive it out of
// the gate under the DPD's nose, shake the cruisers, get it resprayed at SprayDay Auto Paint so
// its plates and colour no longer match, and bring it to Charles. The wanted-level tutorial.
import { addWantedStar } from '../systems/wanted.js';
import { RESPRAY } from '../systems/respray.js';

const LIME = '#a6e22e';

function nearestShop(ctx) {
  const p = ctx.state.player;
  let best = null;
  for (const s of ctx.city.landmarks.sprayShops) if (!best || Math.hypot(s.x - p.x, s.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z)) best = s;
  return best;
}

export const PAINT_JOB = {
  id: 'paint-job',
  number: 3,
  title: 'PAINT JOB',
  brief: 'A client\'s Velora is in the DPD impound. Get it out, cool it down, change its colour.',
  where: "in Charles's yard, Harborside",
  scene: { place: 'DPD Precinct 4 impound', at: (city) => city.landmarks.precinct },
  pay: 2000,
  startAt: (city) => ({ x: city.landmarks.towYard.gate.x + 5, z: city.landmarks.towYard.gate.z + 7 }),
  setup(ctx) {
    const bay = ctx.city.landmarks.precinct.bay;
    const parked = ctx.sim.fleet.nearest(bay.x, bay.z, 3, (c) => !c.driver);
    if (parked) ctx.sim.fleet.remove(parked);
    ctx.vars.car = ctx.spawnCar('sedan', bay.x, bay.z, bay.heading, LIME);
    const g = ctx.city.landmarks.towYard.garage;
    ctx.vars.garage = { x: g.x, z: g.z - 2 };
  },
  failIf(ctx) {
    const car = ctx.vars.car;
    if (ctx.wrecked(car)) return 'The Velora is wrecked. The client wanted it back in one piece.';
    if (ctx.vars.taken && !ctx.driving(car) && !ctx.near(car, 150)) return 'You left the Velora behind.';
    return null;
  },
  stages: [
    {
      goal: 'Go to the DPD impound lot behind Precinct 4 and find the lime-green Velora',
      marker: (ctx) => ctx.vars.car,
      enter(ctx) {
        ctx.call('CHARLES', [
          ['CHARLES', 'A client got his Velora towed. Lime green, you cannot miss it. It is in the impound lot at Precinct 4.'],
          ['ANDREI', 'You want me to rob a police station.'],
          ['CHARLES', 'I want you to collect a car. The police station is just where it is.'],
          ['CHARLES', 'They will see you take it. Lose them, then get it resprayed at SprayDay. Cash, $150.'],
        ]);
      },
      update: (ctx) => ctx.near(ctx.vars.car, 25) || ctx.driving(ctx.vars.car),
    },
    {
      // the gate camera reads the plate on the way out: that is when the DPD knows
      goal: 'Get in the lime Velora (F) and drive it out of the impound gate',
      marker: (ctx) => (ctx.driving(ctx.vars.car) ? ctx.city.landmarks.precinct.gate : ctx.vars.car),
      update(ctx) {
        if (!ctx.driving(ctx.vars.car)) return false;
        ctx.vars.taken = true;
        const car = ctx.vars.car;
        if (car.z < ctx.city.landmarks.precinct.gate.z + 1) return false;
        addWantedStar(ctx.state, 2, 'Impound theft at Precinct 4', car.x, car.z);
        ctx.say([['DPD', 'Unit 4 to all units: a lime Velora just left our own impound lot. Pursue.'], ['ANDREI', 'Collecting a car.']]);
        return true;
      },
    },
    {
      goal: (ctx) => (ctx.stars() > 0 && ctx.state.wanted.seen
        ? 'Police alerted: break their line of sight, then drive into SprayDay Auto Paint (S)'
        : `Respray the Velora at SprayDay Auto Paint (S on the map): $${RESPRAY.price}, stop on the forecourt`),
      marker: (ctx) => nearestShop(ctx),
      update: (ctx) => ctx.vars.car.paint !== LIME && !ctx.vars.car.hot,
    },
    {
      goal: "Deliver the resprayed Velora to Charles's garage in Harborside",
      marker: (ctx) => ctx.vars.garage,
      enter(ctx) {
        ctx.text('CHARLES', 'New colour, new plates, same car. Bring it home.');
      },
      update: (ctx) => ctx.driving(ctx.vars.car) && ctx.stars() === 0 && ctx.near(ctx.vars.garage, 6) && ctx.slow(),
    },
  ],
  passed(ctx) {
    ctx.leaveCar();
    ctx.text('CHARLES', 'The client says it was always that colour. Ghost Car is next, when you are ready.');
  },
};
