// OPEN SOURCE's billboard hack. Every board in Ditbury hangs off one HYPERFLOP ad network, and
// each has a service panel at the foot of its left post. Charles's old debug dongle talks to it:
// Andrei holds E at a panel for a few seconds while the progress bar fills. Three of Preston's
// own boards make a quorum; after the third, the network shows whatever Charles likes on every
// screen in the city. Each panel trips DitburyOS's tamper alarm, so the heat climbs with them
// (missions/open-source.js says how far).
import { COAST_Z } from '../world/road-network.js';
import { emit } from '../core/game-state.js';

export const HACK = { hold: 4, reach: 2.3, timeLimit: 300, quorum: 3 };

// What the network shows after the quorum, on every board in the city: Preston's chat, leaked.
export const LEAKED_CHAT = [
  ['PRESTON MADDOX', '2:14 AM', 'lol the drivers will never notice'],
  ['VP OF VIBES', '2:15 AM', 'should we tell them about the layoffs?'],
  ['PRESTON MADDOX', '2:15 AM', 'call it an upgrade. they love upgrades'],
];

// Charles's three: Preston's yacht board on the beach boulevard, his yacht board in Sunpier's
// back streets and his podcast board at the edge of Downtown.
export function pickHackBoards(city) {
  const picks = [
    city.billboards.find((b) => b.ad === 'maddox-yacht' && b.z > COAST_Z),
    city.billboards.find((b) => b.ad === 'maddox-yacht' && b.z < COAST_Z),
    city.billboards.find((b) => b.ad === 'podcast'),
  ];
  return picks.filter(Boolean);
}

// Where to stand: in front of the left post's panel, on the street side of the board.
export function panelPoint(b) {
  const lx = -b.w / 3;
  const lz = 1.6;
  const c = Math.cos(b.face);
  const s = Math.sin(b.face);
  return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c };
}

export function createHack(city) {
  return pickHackBoards(city).map((board, i) => ({ ...panelPoint(board), board, id: i + 1, progress: 0, done: false }));
}

export const hacksDone = (panels) => panels.filter((p) => p.done).length;

// The unhacked panel Andrei is standing at, if any.
export function panelInReach(panels, p) {
  if (p.mode !== 'foot' || p.dying > 0) return null;
  return panels.find((pn) => !pn.done && Math.hypot(pn.x - p.x, pn.z - p.z) < HACK.reach) ?? null;
}

// One step: E held at a panel fills its bar; letting go keeps what is done. Returns the panel
// that has just been hacked, if one has.
export function stepHack(panels, state, holdingE, dt) {
  const at = panelInReach(panels, state.player);
  if (!at || !holdingE) return null;
  at.progress = Math.min(1, at.progress + dt / HACK.hold);
  if (at.progress < 1) return null;
  at.done = true;
  emit(state, 'billboardHacked', { done: hacksDone(panels), of: panels.length, x: at.x, z: at.z });
  return at;
}

// The floating prompt over the panel: where it is and how far along.
export function hackPrompt(panels, p) {
  const at = panelInReach(panels, p);
  if (!at) return null;
  const pct = Math.round(at.progress * 100);
  return { key: 'E', text: pct ? `HOLD · HACKING ${pct}%` : 'HOLD · HACK BILLBOARD', crime: true, x: at.x, y: 2.4, z: at.z };
}
