// Mission 4, GHOST CAR: HYPERFLOP's robotaxi prototype laps HYPERFLOP Tower on a test loop. It
// brakes for anyone standing in its lane, so Andrei stands in its lane, then takes it. The Ghost
// calls DitburyOS the moment he sits down: three stars and police drones. Lose them all and
// deliver the prototype to Charles, who has questions for its hard drive.
import { addWantedStar } from '../systems/wanted.js';
import { blockAt, laneRun, DIRS } from '../world/road-network.js';

const TEST_LOOP_CRUISE = 11;

// Where the Ghost starts its test loop: halfway along a side of the tower's block, clockwise,
// on the first side with no car in the way.
function loopStart(fleet, { i, j }) {
  const dir = (name) => DIRS.find((d) => d.name === name);
  const sides = [[i, j, dir('east')], [i + 1, j, dir('south')], [i + 1, j + 1, dir('west')], [i, j + 1, dir('north')]];
  const spots = sides.map(([k, m, d]) => {
    const run = laneRun(k, m, d, 1);
    return { x: (run.from.x + run.to.x) / 2, z: (run.from.z + run.to.z) / 2, heading: Math.atan2(d.x, d.z), dir: d, lane: 1, run };
  });
  return spots.find((s) => !fleet.nearest(s.x, s.z, 12)) ?? spots[0];
}

export const GHOST_CAR = {
  id: 'ghost-car',
  number: 4,
  title: 'GHOST CAR',
  brief: "HYPERFLOP's robotaxi prototype brakes for pedestrians. Be one, then take it.",
  where: "in Charles's yard, Harborside",
  scene: { place: 'HYPERFLOP Tower test loop', at: (city) => city.landmarks.hyperflop },
  pay: 3000,
  startAt: (city) => ({ x: city.landmarks.towYard.gate.x + 5, z: city.landmarks.towYard.gate.z + 7 }),
  setup(ctx) {
    const tower = ctx.city.landmarks.hyperflop;
    const block = blockAt(tower.x, tower.z);
    const spot = loopStart(ctx.sim.fleet, block);
    const ghost = ctx.spawnCar('ghost', spot.x, spot.z, spot.heading, '#1b1f26');
    ctx.sim.driveLaps(ghost, spot, block);
    ghost.ai.cruise = TEST_LOOP_CRUISE;
    ghost.ai.keep = true; // never recycled by the traffic system
    ctx.sim.traffic.drivers.push(ghost);
    ctx.vars.ghost = ghost;
    const g = ctx.city.landmarks.towYard.garage;
    ctx.vars.garage = { x: g.x, z: g.z - 2 };
  },
  failIf(ctx) {
    const ghost = ctx.vars.ghost;
    if (ctx.wrecked(ghost)) return 'The Ghost is scrap. HYPERFLOP will call it a planned retirement.';
    if (ctx.vars.taken && !ctx.driving(ghost) && !ctx.near(ghost, 150)) return 'You left the Ghost behind.';
    return null;
  },
  stages: [
    {
      goal: 'Go to HYPERFLOP Tower and find the Ghost prototype lapping the block',
      marker: (ctx) => ctx.vars.ghost,
      enter(ctx) {
        ctx.call('CHARLES', [
          ['CHARLES', 'HYPERFLOP is testing a robotaxi prototype round its tower. Black, cyan lights, no windows. They call it Ghost.'],
          ['CHARLES', 'I wrote its brakes, before they let me go. It stops for anyone in its lane. Every time.'],
          ['ANDREI', 'So I stand in the road.'],
          ['CHARLES', 'You stand in the road. Then you take it. It will scream for DitburyOS, so drive like you mean it.'],
        ]);
      },
      update: (ctx) => ctx.near(ctx.vars.ghost, 40),
    },
    {
      goal: "Stand in the Ghost's lane until it stops for you, then press F to take it",
      marker: (ctx) => ctx.vars.ghost,
      update(ctx) {
        const ghost = ctx.vars.ghost;
        if (!ctx.vars.stopped && Math.abs(ghost.forward) < 0.8 && ctx.near(ghost, 9) && ctx.state.player.mode === 'foot') {
          // it waits politely for a while, long enough to walk round to the door
          ctx.vars.stopped = true;
          ghost.ai.hold = 8;
          ctx.say([['GHOST', 'PEDESTRIAN DETECTED. HAVE A PRODUCTIVE DAY.']]);
        }
        if (ctx.vars.stopped && ghost.ai && ghost.ai.hold <= 0) ctx.vars.stopped = false;
        if (!ctx.driving(ghost)) return false;
        ctx.vars.taken = true;
        addWantedStar(ctx.state, 0, 'Stole the HYPERFLOP Ghost prototype', ghost.x, ghost.z, 3);
        ctx.say([
          ['GHOST', 'UNAUTHORISED DRIVER DETECTED. ALERTING DITBURYOS. PLEASE ENJOY YOUR ARREST.'],
          ['ANDREI', 'Rated four point nine nine. Buckle up.'],
        ]);
        return true;
      },
    },
    {
      goal: (ctx) => (ctx.stars() > 0
        ? `${ctx.stars() >= 5 ? 'Air One, drones' : 'DitburyOS drones'} and the DPD are on you: lose all ${['', 'one', 'two', 'three', 'four', 'five'][ctx.stars()]} star${ctx.stars() > 1 ? 's' : ''} in the Ghost`
        : "Deliver the Ghost to Charles's garage in Harborside"),
      then: (ctx) => (ctx.stars() > 0 ? "Deliver the Ghost to Charles's garage in Harborside" : null),
      marker: (ctx) => (ctx.stars() > 0 ? null : ctx.vars.garage),
      update: (ctx) => ctx.driving(ctx.vars.ghost) && ctx.stars() === 0 && ctx.near(ctx.vars.garage, 6) && ctx.slow(),
    },
  ],
  passed(ctx) {
    ctx.leaveCar();
    ctx.text('CHARLES', 'The Ghost is in the shop. Its hard drive is full of Preston Maddox. This is bigger than cars, Andrei.');
  },
};
