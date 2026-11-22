// Mission 6, OPEN SOURCE: Charles wrote HYPERFLOP's billboard firmware before they let him go,
// and kept a debug dongle. Plug it into the service panels of three of Preston's own boards
// before it burns out; every panel trips DitburyOS's tamper alarm and the heat climbs. After the
// third, every billboard in Ditbury shows Preston's leaked chat. Then lose the heat.
import { addWantedStar } from '../systems/wanted.js';
import { createHack, stepHack, hacksDone, hackPrompt, HACK, LEAKED_CHAT } from '../systems/billboard-hack.js';

const yardRing = (city) => ({ x: city.landmarks.towYard.gate.x + 5, z: city.landmarks.towYard.gate.z + 7 });
const STARS = ['', 'one', 'two', 'three', 'four', 'five'];
const theStars = (n) => (n === 1 ? 'the star' : n === 2 ? 'both stars' : `all ${STARS[n]} stars`);

function nearestPanel(ctx) {
  const p = ctx.state.player;
  let best = null;
  for (const pn of ctx.vars.panels) {
    if (pn.done) continue;
    if (!best || Math.hypot(pn.x - p.x, pn.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z)) best = pn;
  }
  return best;
}

export const OPEN_SOURCE = {
  id: 'open-source',
  number: 6,
  title: 'OPEN SOURCE',
  brief: "Hack three billboards before the timer runs out and show the city Preston's chat.",
  where: "in Charles's yard, Harborside",
  scene: { place: "Preston's billboards", at: (city) => createHack(city)[0] },
  pay: 3500,
  startAt: yardRing,
  setup(ctx) {
    ctx.vars.panels = createHack(ctx.city);
  },
  stages: [
    {
      goal: (ctx) => {
        const n = hacksDone(ctx.vars.panels);
        const heat = ctx.stars() ? ` · DitburyOS is tracing you (${STARS[ctx.stars()]} star${ctx.stars() > 1 ? 's' : ''})` : '';
        return `Hack Preston's billboards: hold E at each service panel (${n}/${HACK.quorum} done)${heat}`;
      },
      marker: (ctx) => nearestPanel(ctx),
      blips: (ctx) => ctx.vars.panels.filter((pn) => !pn.done).map((pn) => ({ x: pn.x, z: pn.z, label: `BILLBOARD ${pn.id}` })),
      prompt: (ctx) => hackPrompt(ctx.vars.panels, ctx.state.player),
      timeLeft: (ctx) => HACK.timeLimit - ctx.stageTime(),
      enter(ctx) {
        ctx.call('CHARLES', [
          ['CHARLES', 'Every billboard in this city hangs off one HYPERFLOP network. I wrote its firmware.'],
          ['CHARLES', 'This dongle opens it, from the service panel at the foot of a board. Three of his boards make a quorum.'],
          ['CHARLES', 'DitburyOS traces every panel you touch, and a cop will not let you finish the next one. The dongle burns out in five minutes.'],
          ['ANDREI', 'What goes on the boards?'],
          ['CHARLES', 'Something from the Ghost\'s hard drive. Preston\'s own words.'],
        ]);
      },
      update(ctx, dt) {
        if (ctx.stageTime() > HACK.timeLimit) return 'The dongle burned out. DitburyOS patched the hole.';
        const hacked = stepHack(ctx.vars.panels, ctx.state, ctx.held('interact'), dt);
        if (!hacked) return false;
        const n = hacksDone(ctx.vars.panels);
        // each of the first two panels trips DitburyOS's tamper alarm (a star each, so shake the
        // patrol before the next panel); the third completes the takeover and the whole DPD
        // watches every screen in the city change: two stars at least
        addWantedStar(ctx.state, 1, n < HACK.quorum ? 'Billboard tampering (DitburyOS tamper alarm)' : 'Hijacked the city billboard network', hacked.x, hacked.z, n < HACK.quorum ? 1 : 2);
        if (n < HACK.quorum) {
          ctx.say([['DITBURYOS', n === 1 ? 'TAMPER ALERT. A BILLBOARD IS FEELING VULNERABLE.' : 'SECOND TAMPER ALERT. THIS IS NOW A PATTERN.']]);
          return false;
        }
        ctx.vars.leaked = true;
        ctx.say([
          ['RADIO DITBURY', 'Breaking news: every billboard in Ditbury is showing what looks like Preston Maddox\'s private chat.'],
          ['RADIO DITBURY', `Quote: "${LEAKED_CHAT[0][2]}". HYPERFLOP says the chat was "taken out of context, and also out of our servers".`],
        ]);
        ctx.text('CHARLES', 'It is live. Every board in the city. Now get out of there before DitburyOS finds you.');
        return true;
      },
    },
    {
      goal: (ctx) => (ctx.stars()
        ? `The whole city is reading Preston's chat. Lose ${theStars(ctx.stars())}`
        : "Back to Charles's yard in Harborside"),
      then: (ctx) => (ctx.stars() ? "Back to Charles's yard in Harborside" : null),
      marker: (ctx) => (ctx.stars() ? null : yardRing(ctx.city)),
      update: (ctx) => ctx.stars() === 0 && ctx.near(yardRing(ctx.city), 7) && (ctx.state.player.mode === 'foot' || ctx.slow()),
    },
  ],
  passed(ctx) {
    ctx.text('CHARLES', '$DITCOIN is down 61% since the boards went up. Preston is throwing a yacht party to calm the investors. Black tie.');
  },
};
