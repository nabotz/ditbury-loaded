// Mission 1, FINAL SHIFT: Andrei's last shift as a human Glide driver. Get in the car outside the
// flat, pick a passenger up at Plaza Tamarind, drop them at HYPERFLOP Tower, get retired by push
// notification, and answer Charles's call. The walking and driving tutorial; it starts as soon as
// a new game does, because Andrei is standing in its ring.
import { blockCentre, roadCoord } from '../world/road-network.js';

const PLAZA_PICKUP = { x: blockCentre(2), z: roadCoord(2) - 3.5 };    // the lane by Plaza Tamarind's kerb
const PLAZA_KERB = { x: blockCentre(2), z: roadCoord(2) - 8.5 };
const TOWER_DROP = { x: blockCentre(5), z: roadCoord(5) - 3.5 };      // in front of HYPERFLOP Tower
const TOWER_DOOR = { x: blockCentre(5), z: roadCoord(5) - 10 };
const STOP_RADIUS = 9.5; // anywhere across the street's four lanes counts as "here"
const PASSENGER_LOOK ={ skin: '#e6b48f', hair: '#d9c38a', top: '#2b2b33', under: '#2b2b33', bottom: '#2b2b33', shoes: '#f5f5f5', jacket: false, cap: null };

export const FINAL_SHIFT = {
  id: 'final-shift',
  number: 1,
  title: 'FINAL SHIFT',
  brief: 'One last Glide ride. Five stars or nothing.',
  where: "at Andrei's flat",
  scene: { place: 'Plaza Tamarind', at: () => PLAZA_PICKUP }, // where the job happens, on the city map
  pay: 400,
  startAt: (city) => city.landmarks.safehouse,
  setup(ctx) {
    const home = ctx.city.landmarks.safehouse;
    // parked up on the kerb outside the flat, out of the traffic lane
    ctx.vars.car = ctx.spawnCar('sedan', home.x + 9, roadCoord(2) + 8.4, Math.PI / 2, '#13c6c6');
    ctx.vars.car.owned = true; // his work car: driving it is not a theft
  },
  // the whole job needs the Velora in one piece
  failIf(ctx) {
    if (ctx.wrecked(ctx.vars.car)) return 'The Velora is wrecked. Glide deducts it from your last pay.';
    return null;
  },
  stages: [
    {
      goal: 'Get in your teal Velora Pendant outside the flat: walk up to it and press F',
      marker: (ctx) => ctx.vars.car,
      enter(ctx) {
        ctx.text('GLIDE', 'Good morning, Andrei! You have 1 ride left on your Glide Driver contract. Drive safe!');
      },
      update: (ctx) => ctx.driving(ctx.vars.car),
    },
    {
      goal: 'Pick up your passenger at Plaza Tamarind and stop beside them',
      marker: () => PLAZA_PICKUP,
      enter(ctx) {
        ctx.text('GLIDE', 'Ride request: Mx. Kestrel, Plaza Tamarind. Surge pricing 0.8x. Rated 3.1 by robots.');
        ctx.vars.passenger = ctx.spawnPerson(PLAZA_KERB.x, PLAZA_KERB.z, 0, 'idle', PASSENGER_LOOK);
        ctx.say([['ANDREI', 'Last ride. Make it a good one.']]);
      },
      update(ctx) {
        if (!ctx.driving(ctx.vars.car) || !ctx.near(PLAZA_PICKUP, STOP_RADIUS) || !ctx.slow()) return false;
        ctx.removePerson(ctx.vars.passenger);
        ctx.say([
          ['PASSENGER', 'Oh. A human driver. How retro.'],
          ['ANDREI', 'Rated four point nine nine. Seatbelt, please.'],
          ['PASSENGER', 'HYPERFLOP Tower. My robotaxi flagged me as a "pedestrian risk".'],
        ]);
        return true;
      },
    },
    {
      goal: 'Drive Mx. Kestrel to HYPERFLOP Tower in Downtown',
      marker: () => TOWER_DROP,
      enter(ctx) {
        ctx.vars.chat = false;
      },
      failIf(ctx) {
        if (!ctx.driving(ctx.vars.car)) return 'You got out. Mx. Kestrel left you one star and walked.';
        if (ctx.stars() >= 2) return 'Mx. Kestrel jumped out at a red light. One star.';
        return null;
      },
      update(ctx) {
        if (!ctx.vars.chat && ctx.stageTime() > 12) {
          ctx.vars.chat = true;
          ctx.say([
            ['PASSENGER', 'I work in Driver Replacement. It is mostly vibes.'],
            ['ANDREI', 'Whose drivers are you replacing?'],
            ['PASSENGER', 'Oh... everyone\'s. Do you validate parking?'],
          ]);
        }
        if (!ctx.near(TOWER_DROP, STOP_RADIUS) || !ctx.slow()) return false;
        ctx.spawnPerson(TOWER_DOOR.x, TOWER_DOOR.z, Math.PI, 'walk', PASSENGER_LOOK);
        ctx.pay(38);
        ctx.text('GLIDE', 'Ride complete: $31 fare + $7 tip. Mx. Kestrel rated you 5 stars.');
        return true;
      },
    },
    {
      goal: 'Wait. Your phone is buzzing.',
      marker: () => null,
      enter(ctx) {
        ctx.text('GLIDE', 'Thanks for 11,402 rides! Your Glide Driver account is now RETIRED. Glide robotaxis will take it from here.');
        ctx.say([['ANDREI', '...Retired? I am thirty-four.']]);
      },
      update: (ctx) => ctx.stageTime() > 5,
    },
    {
      goal: "Answer Charles: drive to Charles's Tow & Salvage in Harborside",
      marker: (ctx) => ctx.vars.gate,
      enter(ctx) {
        const g = ctx.city.landmarks.towYard.gate;
        ctx.vars.gate = { x: g.x, z: g.z - 9 };
        ctx.call('CHARLES', [
          ['CHARLES', 'Andrei! I just heard. Glide pulled the plug on every human driver at once.'],
          ['ANDREI', 'By push notification. With a party emoji.'],
          ['CHARLES', 'Come by the yard. I have work that does not need an app.'],
        ]);
      },
      update: (ctx) => ctx.near(ctx.vars.gate, STOP_RADIUS),
    },
  ],
  passed(ctx) {
    ctx.text('CHARLES', 'Park anywhere. Welcome to the private sector. Next job when you are ready: the ! in my yard.');
  },
};
