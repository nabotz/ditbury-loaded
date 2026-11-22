// Mission 7, BLACK TIE: Preston throws a party on GOLDEN PARACHUTE to calm his investors after
// the leak. The master keycard for HYPERFLOP Tower hangs on his lanyard. Take a speedboat out to
// the yacht, climb aboard at her stern, mingle with your gun down, lift the card off Preston, run
// back to the boat through MADDOX SECURE, shake the drones on the water and bring the card to
// Charles at the Harborside quay.
import { addWantedStar } from '../systems/wanted.js';
import { postGuards, placeMaddox, alertSecurity, dismissSecurity, maddoxOf } from '../ai/private-security.js';
import { CHARLES_LOOK, partyLook } from '../actors/humanoid-model.js';
import { YACHT_DECK, onYachtDeck, groundHeight, DOCK } from '../world/ground.js';
import { YACHT } from '../world/marina-plan.js';

const LIFT_TIME = 2.5;      // seconds of E held beside Preston
const LIFT_REACH = 1.9;
const STERN = { x: YACHT.x - YACHT.length / 2 - 3.6, z: YACHT.z }; // a boat's bow touching her transom
const QUAY = { x: -35, z: DOCK.z1 + 4 };       // where Charles waits, on the water side of the quay
const CHARLES_SPOT = { x: -35, z: DOCK.z1 - 2.5 };
const DECK_MID = (YACHT_DECK.z0 + YACHT_DECK.z1) / 2;

// The deck at the party: Preston at the stern rail toasting his guests, MADDOX SECURE in the
// corners and by the bar, a dozen guests between them.
const MADDOX_SPOT = { x: YACHT_DECK.x0 + 2.6, z: DECK_MID };
const DECK_POSTS = [
  { x: YACHT_DECK.x0 + 1.2, z: YACHT_DECK.z0 + 1, side: 1 }, { x: YACHT_DECK.x0 + 1.2, z: YACHT_DECK.z1 - 1, side: -1 },
  { x: YACHT_DECK.x1 - 1.3, z: YACHT_DECK.z0 + 1.2, side: 1 }, { x: YACHT_DECK.x1 - 1.3, z: YACHT_DECK.z1 - 1.2, side: -1 },
];
const GUESTS = [];
for (let k = 0; k < 10; k++) GUESTS.push({ x: YACHT_DECK.x0 + 5 + (k % 5) * 1.9, z: YACHT_DECK.z0 + 2 + Math.floor(k / 5) * 5.2 + (k % 2) * 0.8 });

const yachtFloor = (x, z) => groundHeight(x, z);
const inBoat = (ctx) => !!(ctx.state.player.mode === 'car' && ctx.state.player.car?.spec.boat);

function nearestBerth(ctx) {
  const p = ctx.state.player;
  let best = null;
  for (const b of ctx.city.marina.berths) if (b.where !== 'marina' && (!best || Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z))) best = b;
  return best;
}

export const BLACK_TIE = {
  id: 'black-tie',
  number: 7,
  title: 'BLACK TIE',
  brief: "Take a speedboat to Preston Maddox's yacht party and lift the master keycard.",
  where: "in Charles's yard, Harborside",
  pay: 5000,
  startAt: (city) => ({ x: city.landmarks.towYard.gate.x + 5, z: city.landmarks.towYard.gate.z + 7 }),
  setup(ctx) {
    const sec = ctx.sim.security;
    postGuards(sec, DECK_POSTS, { x: YACHT_DECK.x1, z: DECK_MID });
    placeMaddox(sec, { at: MADDOX_SPOT, heading: Math.PI / 2, floor: yachtFloor, exit: [{ x: YACHT_DECK.x1 - 0.4, z: DECK_MID }] });
    GUESTS.forEach((g, i) => ctx.spawnPerson(g.x, g.z, Math.atan2(MADDOX_SPOT.x - g.x, MADDOX_SPOT.z - g.z), 'idle', partyLook(i)));
    ctx.vars.charles = ctx.spawnPerson(CHARLES_SPOT.x, CHARLES_SPOT.z, 0, 'idle', CHARLES_LOOK);
  },
  cleanUp(ctx) {
    dismissSecurity(ctx.sim.security);
  },
  failIf(ctx) {
    const boat = ctx.vars.boat;
    if (ctx.vars.keycard && boat && ctx.wrecked(boat) && !inBoat(ctx)) return 'Your boat went down with the keycard plan. Andrei still cannot swim.';
    return null;
  },
  stages: [
    {
      goal: 'Take a speedboat: they are moored by the Sunpier pier and the Harborside quay (B on the map)',
      marker: (ctx) => nearestBerth(ctx),
      enter(ctx) {
        ctx.call('CHARLES', [
          ['CHARLES', 'Preston is throwing a party on GOLDEN PARACHUTE to calm his investors. Black tie.'],
          ['CHARLES', 'The master keycard for HYPERFLOP Tower hangs on his lanyard. Always. He thinks it looks humble.'],
          ['ANDREI', 'I do not own a tie.'],
          ['CHARLES', 'You own a speedboat as of now. Keep your gun down until the card is yours.'],
        ]);
      },
      update(ctx) {
        if (!inBoat(ctx)) return false;
        ctx.vars.boat = ctx.state.player.car;
        return true;
      },
    },
    {
      goal: "Take the speedboat out to GOLDEN PARACHUTE in Sunpier Marina, pull up at her stern and climb aboard (F)",
      marker: () => STERN,
      update(ctx) {
        const p = ctx.state.player;
        if (inBoat(ctx)) ctx.vars.boat = p.car;
        if (p.mode !== 'foot' || !onYachtDeck(p.x, p.z)) return false;
        ctx.say([
          ['MADDOX SECURE', 'Black tie only, sir.'],
          ['ANDREI', 'I am the DJ.'],
          ['MADDOX SECURE', '...Fair. Keep it below a hundred and twenty beats.'],
          ['PRESTON', 'To DitburyOS! And to the drivers, who will never notice!'],
        ]);
        return true;
      },
    },
    {
      goal: "Mingle. Get behind Preston at the stern rail and hold E to lift the keycard off his lanyard. Gun down.",
      marker: (ctx) => maddoxOf(ctx.sim.security),
      prompt(ctx) {
        const vip = maddoxOf(ctx.sim.security);
        const p = ctx.state.player;
        if (!vip || p.mode !== 'foot' || Math.hypot(vip.x - p.x, vip.z - p.z) > LIFT_REACH) return null;
        const pct = Math.round(((ctx.vars.lift ?? 0) / LIFT_TIME) * 100);
        return { key: 'E', text: pct ? `HOLD · LIFTING THE KEYCARD ${pct}%` : 'HOLD · LIFT THE KEYCARD', crime: true, x: vip.x, y: vip.y + 2.3, z: vip.z };
      },
      update(ctx, dt) {
        const sec = ctx.sim.security;
        if (sec.alerted) return 'Preston locked himself in the saloon with the keycard. Black tie means guns down.';
        const vip = maddoxOf(sec);
        const p = ctx.state.player;
        const close = vip && p.mode === 'foot' && Math.hypot(vip.x - p.x, vip.z - p.z) < LIFT_REACH;
        if (close && ctx.held('interact')) ctx.vars.lift = (ctx.vars.lift ?? 0) + dt;
        if ((ctx.vars.lift ?? 0) < LIFT_TIME) return false;
        ctx.vars.keycard = true;
        ctx.say([['PRESTON', 'Was that... my lanyard? MY LANYARD! SECURITY!']]);
        alertSecurity(ctx.sim, 'lifted');
        return true;
      },
    },
    {
      goal: 'The keycard is yours. Back to your speedboat through MADDOX SECURE',
      marker: (ctx) => ctx.vars.boat,
      update: (ctx) => inBoat(ctx),
    },
    {
      goal: (ctx) => (ctx.stars()
        ? `DitburyOS sent its drones out over the water: lose ${ctx.stars() === 1 ? 'the star' : ctx.stars() === 2 ? 'both stars' : `all ${['', '', '', 'three', 'four', 'five'][ctx.stars()]} stars`}`
        : 'Bring the keycard to Charles at the Harborside quay'),
      marker: (ctx) => (ctx.stars() ? null : QUAY),
      enter(ctx) {
        const p = ctx.state.player;
        addWantedStar(ctx.state, 0, 'Theft aboard GOLDEN PARACHUTE', p.x, p.z, 3);
        ctx.say([['DITBURYOS', 'THEFT ABOARD A SHAREHOLDER VESSEL. DRONES ARE ON THEIR WAY. PLEASE STAY IN YOUR LANE. THERE ARE NO LANES.']]);
      },
      update: (ctx) => ctx.stars() === 0 && ctx.near(QUAY, 10) && ctx.slow(),
    },
  ],
  passed(ctx) {
    ctx.say([
      ['CHARLES', 'The master keycard. He really did wear it on a lanyard.'],
      ['ANDREI', 'Humble.'],
    ]);
    ctx.text('CHARLES', 'This card opens the DitburyOS core under HYPERFLOP Tower. One switch, and the city is ours again. Come to the yard when you are ready.');
  },
};
