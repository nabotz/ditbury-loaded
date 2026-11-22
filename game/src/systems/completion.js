// How much of Ditbury Andrei has done, as one percentage for the city map, the pause menu and the
// save card: the eight story jobs count for half, the side activities, Charles's upgrades and the
// arsenal share the other half. Each row says what it is, how many are done and of how many.
import { STORY_LENGTH } from '../missions/index.js';
import { activityTally } from '../activities/index.js';
import { GUNS } from '../combat/weapons.js';

const FARES_FOR_FULL = 10;

export const COMPLETION_WEIGHTS = { story: 50, races: 10, exports: 10, posters: 10, fares: 8, upgrades: 7, arsenal: 5 };

// `posterCount`: how many Preston posters are up in the city (sim.activities.posters.list.length).
export function completionView(state, posterCount) {
  const t = activityTally(state, posterCount);
  const up = state.progress.upgrades;
  const rows = [
    { id: 'story', name: 'STORY JOBS', done: state.story.done.length, of: STORY_LENGTH },
    { id: 'races', name: 'STREET RACES WON', done: t.racesWon, of: t.races },
    { id: 'exports', name: 'EXPORT LIST', done: t.exported, of: t.exports },
    { id: 'posters', name: 'PRESTON POSTERS', done: t.posters, of: t.postersOf },
    { id: 'fares', name: 'HUMAN TAXI FARES', done: Math.min(FARES_FOR_FULL, t.fares), of: FARES_FOR_FULL },
    { id: 'upgrades', name: "CHARLES'S UPGRADES", done: up.engine + up.armour + up.grip, of: 9 },
    { id: 'arsenal', name: 'ARSENAL', done: GUNS.filter((g) => state.player.arsenal.owned.includes(g)).length, of: GUNS.length },
  ];
  let percent = 0;
  for (const r of rows) percent += COMPLETION_WEIGHTS[r.id] * (r.of ? Math.min(1, r.done / r.of) : 0);
  return { percent: Math.round(percent * 10) / 10, rows };
}
