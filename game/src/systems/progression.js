// STREET REP: what Ditbury's human economy thinks of Andrei. Story jobs, Human Taxi fares, street
// races, cars for Charles's export list and every Preston poster torn down earn REP; each of the
// six levels has a name and a perk (cheaper resprays, bigger tips, Rick's discount, a vest after
// every respawn, double race prizes). The HUD shows the level and the bar to the next one, and
// the record of every side activity lives here too, so one slice of the state saves it all.
import { emit } from '../core/game-state.js';

export const REP_LEVELS = [
  { level: 1, name: 'NOBODY', at: 0, perk: 'Ditbury has not noticed you yet' },
  { level: 2, name: 'HUSTLER', at: 400, perk: 'SprayDay knows your face: resprays $100' },
  { level: 3, name: 'WHEELMAN', at: 1200, perk: 'Human Taxi tips +25%' },
  { level: 4, name: 'FIXER', at: 2800, perk: "Ricochet Rick's gives you 20% off" },
  { level: 5, name: 'LOCAL HERO', at: 5500, perk: 'A Kevlite vest after every respawn' },
  { level: 6, name: 'KING OF DITBURY', at: 9500, perk: 'Street race prizes doubled' },
];

// REP for each kind of deed; a story job earns an eighth of its pay.
export const REP_FOR = { fare: 60, race: 90, raceWin: 300, export: 150, exportListDone: 900, poster: 40, allPosters: 800, mission: (pay) => Math.round(pay / 8) };

export function createProgress() {
  return {
    rep: 0,
    fares: 0, bestStreak: 0, faresEarned: 0,
    racesWon: [], raceBest: {},
    exported: [],
    posters: [],
    upgrades: { engine: 0, armour: 0, grip: 0 },
    bestCombo: 0, bestComboMult: 0, // the biggest driving combo banked (systems/driving-combos.js)
    hints: [], // which of Charles's how-to texts have been sent
  };
}

export function levelFor(rep) {
  let lv = REP_LEVELS[0];
  for (const l of REP_LEVELS) if (rep >= l.at) lv = l;
  return lv;
}

export const repLevel = (state) => levelFor(state.progress.rep).level;
export const hasPerk = (state, level) => repLevel(state) >= level;

// Adds REP for a deed and announces a new level with its perk.
export function addRep(state, amount, why) {
  const before = levelFor(state.progress.rep);
  state.progress.rep += amount;
  const after = levelFor(state.progress.rep);
  emit(state, 'repGained', { amount, why });
  if (after.level > before.level) emit(state, 'repLevel', { level: after.level, name: after.name, perk: after.perk });
}

// Story jobs feed the bar too: the runner says a job passed, REP follows.
export function stepProgression(state) {
  for (const e of state.events) if (e.type === 'missionPassed') addRep(state, REP_FOR.mission(e.pay), 'story');
}

// What the HUD's REP bar shows: level, name, the fill to the next level.
export function repView(state) {
  const rep = state.progress.rep;
  const lv = levelFor(rep);
  const next = REP_LEVELS[lv.level] ?? null;
  const fill = next ? (rep - lv.at) / (next.at - lv.at) : 1;
  return { level: lv.level, name: lv.name, rep, next: next?.at ?? null, fill: Math.max(0, Math.min(1, fill)) };
}
