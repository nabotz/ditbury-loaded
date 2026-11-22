// Mission 2, COLD START: steal a Vortex GT from a Palm Heights driveway for Charles's chop shop.
// The car phones home the moment Andrei sits in it, so the DPD comes looking: lose the stars,
// then bring it into the garage in the yard in one piece. The car theft tutorial.
import { DISTRICTS, districtAt } from '../world/districts.js';
import { blockCentre } from '../world/road-network.js';
import { addWantedStar } from '../systems/wanted.js';

const OWNER_LOOK = { skin: '#f1c7a3', hair: '#d9c38a', top: '#f4efe4', under: '#f4efe4', bottom: '#f4efe4', shoes: '#c49a6c', jacket: true, cap: null };

// The villa driveway in Palm Heights nearest the district's heart.
function targetDriveway(city) {
  const seat = DISTRICTS.heights.seat;
  const sx = blockCentre(seat[0] - 0.5);
  const sz = blockCentre(seat[1] - 0.5);
  let best = null;
  let bestD = Infinity;
  for (const spot of city.parking) {
    if (districtAt(spot.x, spot.z).id !== 'heights') continue;
    const d = Math.hypot(spot.x - sx, spot.z - sz);
    if (d < bestD) { bestD = d; best = spot; }
  }
  return best;
}

export const COLD_START = {
  id: 'cold-start',
  number: 2,
  title: 'COLD START',
  brief: 'A buyer wants a Vortex GT. A Palm Heights villa has one.',
  where: "in Charles's yard, Harborside",
  scene: { place: 'Palm Heights villas', at: targetDriveway },
  pay: 1200,
  startAt: (city) => ({ x: city.landmarks.towYard.gate.x + 5, z: city.landmarks.towYard.gate.z + 7 }),
  setup(ctx) {
    const spot = targetDriveway(ctx.city);
    const fleet = ctx.sim.fleet;
    const parked = fleet.nearest(spot.x, spot.z, 2.5, (c) => !c.driver);
    if (parked) fleet.remove(parked);
    ctx.vars.car = ctx.spawnCar('sports', spot.x, spot.z, spot.heading, '#c0c4c8');
    const side = { x: spot.x + Math.cos(spot.heading) * 3.2, z: spot.z - Math.sin(spot.heading) * 3.2 };
    ctx.vars.owner = ctx.spawnPerson(side.x, side.z, spot.heading, 'idle', OWNER_LOOK);
    const g = ctx.city.landmarks.towYard.garage;
    ctx.vars.garage = { x: g.x, z: g.z - 2 };
  },
  failIf(ctx) {
    const car = ctx.vars.car;
    if (ctx.wrecked(car)) return 'The Vortex GT is scrap. The buyer wanted it in one piece.';
    if (ctx.vars.stolen && !ctx.driving(car) && !ctx.near(car, 120)) return 'You left the Vortex GT behind.';
    return null;
  },
  stages: [
    {
      goal: 'Go to Palm Heights and find the silver Vortex GT in a villa driveway',
      marker: (ctx) => ctx.vars.car,
      enter(ctx) {
        ctx.call('CHARLES', [
          ['CHARLES', 'A buyer wants a Vortex GT. There is a silver one in a driveway up in Palm Heights.'],
          ['CHARLES', 'The owner calls it "a lifestyle". It is a car. Bring it to my garage.'],
          ['ANDREI', 'Any alarm?'],
          ['CHARLES', 'It does not have an alarm. It has an app. Same thing, but smug.'],
        ]);
      },
      update: (ctx) => ctx.near(ctx.vars.car, 30) || ctx.driving(ctx.vars.car),
    },
    {
      goal: 'Steal the Vortex GT: walk up to the driver door and press F',
      marker: (ctx) => ctx.vars.car,
      enter(ctx) {
        ctx.say([['OWNER', 'Hey! Are you my valet? You look like a valet.']]);
      },
      update(ctx) {
        if (!ctx.driving(ctx.vars.car)) return false;
        ctx.vars.stolen = true;
        const car = ctx.vars.car;
        addWantedStar(ctx.state, 2, 'Stole a Vortex GT (it phoned home)', car.x, car.z);
        ctx.vars.owner.mode = 'flee';
        ctx.vars.owner.threat = { x: car.x, z: car.z };
        ctx.text('CHARLES', 'It is calling the DPD on you. Lose them before you come anywhere near my yard.');
        ctx.say([
          ['OWNER', 'That car has an NFT of itself! Nimbus, call the police! No, the human ones!'],
          ['ANDREI', 'Cold start. Warm getaway.'],
        ]);
        return true;
      },
    },
    {
      goal: (ctx) => (ctx.stars() > 0
        ? 'Police alerted: lose the DPD in the Vortex GT, then head for the yard'
        : "Deliver the Vortex GT to the garage in Charles's yard (Harborside)"),
      then: (ctx) => (ctx.stars() > 0 ? "Deliver the Vortex GT to Charles's garage" : null),
      marker: (ctx) => (ctx.stars() > 0 ? null : ctx.vars.garage),
      update(ctx) {
        if (!ctx.driving(ctx.vars.car)) return false;
        return ctx.stars() === 0 && ctx.near(ctx.vars.garage, 6) && ctx.slow();
      },
    },
  ],
  // Andrei steps out and the Vortex GT rolls into the chop shop (the clean-up takes it away)
  passed(ctx) {
    ctx.leaveCar();
    ctx.text('CHARLES', 'Buyer paid. The Vortex GT is already three different cars. Get some sleep.');
  },
};
