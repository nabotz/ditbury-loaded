// Mission 5, LIVE FIRE: Preston Maddox launches DitburyOS live on Sunpier Beach. Andrei walks up
// through the crowd to ask a question for the drivers; MADDOX SECURE answers it. Down the guards
// while Preston runs for his tender and his yacht, then lose the DPD that DitburyOS calls the
// moment its jammer goes quiet, and get back to Charles.
import { addWantedStar } from '../systems/wanted.js';
import { giveWeapon, GUNS } from '../combat/weapons.js';
import { postGuards, placeMaddox, alertSecurity, dismissSecurity, guardsUp, maddoxGone } from '../ai/private-security.js';
import { LAUNCH, GUARD_POSTS, GUARD_RALLY, SECURITY_CARS, MADDOX_EXIT, TENDER, TENDER_ROUTE, audienceSpots } from '../world/launch-plan.js';
import { clearDialogue } from '../story/dialogue.js';
import { groundHeight } from '../world/ground.js';

// MADDOX SECURE drives black Veloras: low enough to shoot over, which is the point of them
const SECURITY_BLACK = '#15171c';
const SECURITY_ARMOUR = 0.45;
const SPOT_HIM_AFTER = 24; // seconds of keynote before Preston notices who is in the front row

const KEYNOTE = [
  ['PRESTON', 'Ditbury! Tonight your city gets an operating system.'],
  ['PRESTON', 'No drivers. No traffic cops. No small talk. Just DitburyOS, running everything, forever.'],
  ['PRESTON', 'And to every driver we replaced: thank you for your data. You were a great training set.'],
  ['PRESTON', 'Pre-orders for $DITCOIN are open. Phones are jammed, so remember the address.'],
];

const yardRing = (city) => ({ x: city.landmarks.towYard.gate.x + 5, z: city.landmarks.towYard.gate.z + 7 });

// Where Preston's feet are: the stage deck, else the sand (or knee-deep in the shallows)
function onStageOrSand(x, z) {
  const { deck } = LAUNCH;
  if (Math.abs(x - LAUNCH.x) < deck.w / 2 && Math.abs(z - LAUNCH.z) < deck.d / 2 + 0.6) return deck.top;
  return Math.max(groundHeight(x, z), -0.9);
}

function nearestGuard(ctx) {
  const p = ctx.state.player;
  let best = null;
  for (const g of ctx.sim.security.guards) {
    if (g.mode === 'out' || g.mode === 'knocked') continue;
    if (!best || Math.hypot(g.x - p.x, g.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z)) best = g;
  }
  return best;
}

export const LIVE_FIRE = {
  id: 'live-fire',
  number: 5,
  title: 'LIVE FIRE',
  brief: 'Crash the DitburyOS launch party on Sunpier Beach.',
  where: "in Charles's yard, Harborside",
  pay: 4000,
  startAt: yardRing,
  setup(ctx) {
    const sec = ctx.sim.security;
    // armoured, which makes one the best getaway car on the beach afterwards
    for (const v of SECURITY_CARS) ctx.spawnCar('sedan', v.x, v.z, v.heading, SECURITY_BLACK).armour = SECURITY_ARMOUR;
    const tender = ctx.spawnCar('speedboat', TENDER.x, TENDER.z, TENDER.heading, '#f5f5f5');
    postGuards(sec, GUARD_POSTS, LAUNCH.front, GUARD_RALLY);
    placeMaddox(sec, { at: LAUNCH.podium, floor: onStageOrSand, exit: MADDOX_EXIT, tender, route: TENDER_ROUTE });
    for (const s of audienceSpots()) ctx.spawnPerson(s.x, s.z, s.heading, 'idle');
    // Charles's loaner, if Andrei has no gun of his own, and a vest from a DPD surplus auction
    const p = ctx.state.player;
    if (!GUNS.some((g) => p.arsenal.owned.includes(g))) {
      giveWeapon(p.arsenal, 'pistol', 48);
      ctx.vars.loaner = true;
    }
    p.armor = Math.max(p.armor, 100);
  },
  cleanUp(ctx) {
    dismissSecurity(ctx.sim.security);
  },
  failIf(ctx) {
    if (ctx.vars.fight && guardsUp(ctx.sim.security) > 0 && !ctx.near(LAUNCH, 260)) return 'You ran from the launch. Preston calls it a successful soft launch.';
    return null;
  },
  stages: [
    {
      goal: 'Go to the DitburyOS launch on Sunpier Beach',
      marker: () => LAUNCH.front,
      enter(ctx) {
        ctx.call('CHARLES', [
          ['CHARLES', 'Preston is launching DitburyOS live on Sunpier Beach. Stage, screens, the works.'],
          ['CHARLES', 'His guards are MADDOX SECURE. Mall cops with venture funding and submachine guns.'],
          ['ANDREI', 'And I do what, clap?'],
          ['CHARLES', 'Get to the front and ask him a question for the drivers. They will not let him answer.'],
        ]);
        ctx.text('CHARLES', ctx.vars.loaner
          ? 'Bayline 9 and a Kevlite vest under your seat. 48 rounds. Do not tell my insurer.'
          : 'Wear the Kevlite vest I left you. DPD surplus auction. Barely shot.');
      },
      update: (ctx) => ctx.near(LAUNCH.front, 45) || ctx.sim.security.alerted,
    },
    {
      goal: 'Push through the crowd to the front: Preston Maddox is on stage',
      marker: () => LAUNCH.front,
      enter(ctx) {
        if (!ctx.sim.security.alerted) ctx.say(KEYNOTE);
      },
      update(ctx) {
        const sec = ctx.sim.security;
        if (!sec.alerted && (ctx.near(LAUNCH.front, 5) || (ctx.stageTime() > SPOT_HIM_AFTER && ctx.near(LAUNCH.front, 30)))) {
          ctx.vars.spotted = true;
          clearDialogue(ctx.state.dialogue);
          ctx.say([
            ['PRESTON', 'Is that... a driver? A four point nine nine? Security, deprecate him.'],
            ['ANDREI', 'Question about the severance package!'],
          ]);
          alertSecurity(ctx.sim, 'spotted');
        }
        return sec.alerted;
      },
    },
    {
      goal: (ctx) => `MADDOX SECURE opened fire: down the guards (${guardsUp(ctx.sim.security)} of ${GUARD_POSTS.length} still up)`,
      marker: (ctx) => nearestGuard(ctx),
      enter(ctx) {
        ctx.vars.fight = true;
        if (!ctx.vars.spotted) {
          // Andrei opened the Q&A himself: the keynote is over
          clearDialogue(ctx.state.dialogue);
          ctx.say([['PRESTON', 'Security! Earn your tokens!']]);
        }
      },
      update: (ctx) => guardsUp(ctx.sim.security) === 0,
    },
    {
      goal: (ctx) => {
        const s = ctx.stars();
        if (!s) return "The heat is off. Back to Charles's yard";
        const away = maddoxGone(ctx.sim.security) ? 'Preston is safe on GOLDEN PARACHUTE' : 'Preston is getting away by boat';
        const which = s === 1 ? 'the star' : s === 2 ? 'both stars' : `all ${['', 'one', 'two', 'three', 'four', 'five'][s]} stars`;
        return `${away}, and DitburyOS called the DPD: lose ${which}`;
      },
      marker: () => null,
      enter(ctx) {
        const p = ctx.state.player;
        ctx.vars.launchCrashed = true; // the LED wall gives up with the last guard
        addWantedStar(ctx.state, 0, 'Shootout at the DitburyOS launch', p.x, p.z, 3);
        ctx.say([['DITBURYOS', 'JAMMER OFFLINE. INCIDENT AT LAUNCH. DISPATCHING THE DPD. THE LAUNCH WAS A SUCCESS.']]);
        ctx.call('CHARLES', [
          ['CHARLES', 'He got on a boat. Of course he has a boat. He is going to his yacht.'],
          ['CHARLES', 'Every cop in Ditbury is coming to that beach. Lose them and come home.'],
        ]);
      },
      update: (ctx) => ctx.stars() === 0,
    },
    {
      goal: "Back to Charles's yard in Harborside",
      marker: (ctx) => yardRing(ctx.city),
      update: (ctx) => ctx.stars() === 0 && ctx.near(yardRing(ctx.city), 7) && (ctx.state.player.mode === 'foot' || ctx.slow()),
    },
  ],
  passed(ctx) {
    ctx.text('CHARLES', 'Preston is telling the press it was a stress test. I have something for his billboards. Come back when you are ready.');
  },
};
