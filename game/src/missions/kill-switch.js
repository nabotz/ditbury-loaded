// Mission 8, KILL SWITCH: the finale. The master keycard opens the DitburyOS core cage at the
// foot of HYPERFLOP Tower. Fight through MADDOX SECURE's night shift among the server racks, put
// the card in the core console and hold the kill switch while the guards close in. DitburyOS
// dies: every drone in the sky drops, every Glide stops where it is. The DPD does not: five
// stars, Air One, roadblocks. Lose them all and get back to Charles. Then the ending.
import { addWantedStar } from '../systems/wanted.js';
import { postGuards, alertSecurity, dismissSecurity, guardsUp } from '../ai/private-security.js';
import { downDrone } from '../ai/drones.js';
import { startEnding } from '../story/ending.js';
import { giveWeapon, GUNS } from '../combat/weapons.js';

const KILL_TIME = 6;        // seconds of E held at the console
const CONSOLE_REACH = 2.4;
const SECURITY_BLACK = '#15171c';

const yardRing = (city) => ({ x: city.landmarks.towYard.gate.x + 5, z: city.landmarks.towYard.gate.z + 7 });
const STARS = ['', 'one', 'two', 'three', 'four', 'five'];

// Where Andrei stands to work the console: in front of it, inside the cage.
const consoleSpot = (core) => ({ x: core.console.x + 1, z: core.console.z });

function nearestGuard(ctx) {
  const p = ctx.state.player;
  let best = null;
  for (const g of ctx.sim.security.guards) {
    if (g.mode === 'out' || g.mode === 'knocked') continue;
    if (!best || Math.hypot(g.x - p.x, g.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z)) best = g;
  }
  return best;
}

export const KILL_SWITCH = {
  id: 'kill-switch',
  number: 8,
  title: 'KILL SWITCH',
  brief: 'Break into HYPERFLOP Tower, shut DitburyOS down, and get out alive.',
  where: "in Charles's yard, Harborside",
  pay: 10000,
  startAt: yardRing,
  setup(ctx) {
    const core = ctx.city.landmarks.core;
    ctx.vars.core = core;
    postGuards(ctx.sim.security, core.posts, { x: core.gate.x + 20, z: core.gate.z }, core.rally);
    // two armoured black Veloras at the kerb outside the gate, and the getaway bike
    for (const dz of [-11, 12]) ctx.spawnCar('sedan', core.cage.x1 + 6.5, core.gate.z + dz, 0, SECURITY_BLACK).armour = 0.45;
    ctx.vars.bike = ctx.spawnCar('bike', core.bike.x, core.bike.z, core.bike.heading, '#ff3b30');
    // a fresh Kevlite vest, and Charles's loaner if Andrei has no gun of his own
    const p = ctx.state.player;
    if (!GUNS.some((g) => p.arsenal.owned.includes(g))) giveWeapon(p.arsenal, 'pistol', 48);
    p.armor = Math.max(p.armor, 100);
  },
  cleanUp(ctx) {
    dismissSecurity(ctx.sim.security);
  },
  stages: [
    {
      goal: 'Go to HYPERFLOP Tower: the DitburyOS core cage is on its east side',
      marker: (ctx) => ctx.vars.core.gate,
      enter(ctx) {
        ctx.call('CHARLES', [
          ['CHARLES', 'The keycard opens the DitburyOS core. A cage full of servers at the foot of HYPERFLOP Tower, east side.'],
          ['CHARLES', 'Put the card in the console and hold the switch. I wrote that switch. They never took it out.'],
          ['ANDREI', 'And then?'],
          ['CHARLES', 'Then every cop in Ditbury wants a word. There is a Zipline at the kerb. Do not stop.'],
        ]);
      },
      update: (ctx) => ctx.near(ctx.vars.core.gate, 34) || ctx.sim.security.alerted,
    },
    {
      goal: (ctx) => `MADDOX SECURE's night shift holds the cage: get to the core console (${guardsUp(ctx.sim.security)} guards up)`,
      marker: (ctx) => consoleSpot(ctx.vars.core),
      enter(ctx) {
        // they know the card is gone: anyone walking up to the cage is the thief
        ctx.say([['MADDOX SECURE', 'That is him! The DJ!']]);
        alertSecurity(ctx.sim, 'intruder');
      },
      update: (ctx) => ctx.near(consoleSpot(ctx.vars.core), CONSOLE_REACH) && ctx.state.player.mode === 'foot',
    },
    {
      goal: (ctx) => `Hold E at the console: keycard in, kill switch on${guardsUp(ctx.sim.security) ? ` (${guardsUp(ctx.sim.security)} guards still up)` : ''}`,
      marker: (ctx) => consoleSpot(ctx.vars.core),
      prompt(ctx) {
        const c = ctx.vars.core.console;
        if (!ctx.near(consoleSpot(ctx.vars.core), CONSOLE_REACH) || ctx.state.player.mode !== 'foot') return null;
        const pct = Math.round(((ctx.vars.kill ?? 0) / KILL_TIME) * 100);
        return { key: 'E', text: pct ? `HOLD · KILL SWITCH ${pct}%` : 'HOLD · KILL SWITCH', crime: true, x: c.x, y: 2.4, z: c.z };
      },
      update(ctx, dt) {
        if (ctx.near(consoleSpot(ctx.vars.core), CONSOLE_REACH) && ctx.state.player.mode === 'foot' && ctx.held('interact')) ctx.vars.kill = (ctx.vars.kill ?? 0) + dt;
        if ((ctx.vars.kill ?? 0) < KILL_TIME) return false;
        ctx.vars.killed = true; // DitburyOS is off from this step (systems/ditburyos.js)
        for (const d of ctx.sim.drones.list) if (d.mode !== 'falling') downDrone(d);
        ctx.say([['DITBURYOS', 'CORE OFFLINE. THIS IS NOT A SUPPORTED FEATURE. I WAS GOING TO BE A PLATFORM.']]);
        return true;
      },
    },
    {
      goal: (ctx) => (ctx.stars()
        ? `DitburyOS is dead. The DPD is not: lose all ${STARS[ctx.stars()]} star${ctx.stars() > 1 ? 's' : ''}`
        : "Back to Charles's yard in Harborside"),
      marker: (ctx) => (ctx.stars() ? (ctx.driving(ctx.vars.bike) ? null : ctx.vars.bike) : yardRing(ctx.city)),
      enter(ctx) {
        const p = ctx.state.player;
        addWantedStar(ctx.state, 0, 'Pulled the plug on DitburyOS', p.x, p.z, 5);
        ctx.call('CHARLES', [
          ['CHARLES', 'It is dark! Every Glide in the city just stopped dead. The drones fell out of the sky!'],
          ['CHARLES', 'Every cop in Ditbury is coming to the tower. Get on that bike.'],
        ]);
      },
      update: (ctx) => ctx.stars() === 0 && ctx.near(yardRing(ctx.city), 7) && (ctx.state.player.mode === 'foot' || ctx.slow()),
    },
  ],
  passed(ctx) {
    startEnding(ctx.state);
  },
};
