// A story job's own record, for the MISSION PASSED card: when the job starts, the counters Andrei
// carries are noted; while it runs, the most heat and the best combo banked are kept; when it is
// passed, the differences are the job's numbers (time, accuracy, takedowns, distance, the most
// heat, the best combo, REP and cash).
import { REP_FOR } from './progression.js';

export function startJobStats(state) {
  const s = state.stats;
  return {
    at: state.time, shots: s.shotsFired ?? 0, hits: s.shotsHit ?? 0,
    downed: (s.officersDowned ?? 0) + (s.guardsDowned ?? 0) + (s.dronesDowned ?? 0) + (s.helicoptersDowned ?? 0),
    distance: state.player.driveDistance ?? 0, rep: state.progress.rep, stars: 0, combo: 0,
  };
}

// Every step of the job: the most stars, the best combo banked.
export function stepJobStats(js, state) {
  js.stars = Math.max(js.stars, state.wanted.stars);
  for (const e of state.events) if (e.type === 'comboBanked') js.combo = Math.max(js.combo, e.cash);
}

const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// The card's grid: [label, value] pairs. `pay` is the job's pay (its REP is added after the card).
export function jobStatsRows(js, state, pay) {
  const s = state.stats;
  const shots = (s.shotsFired ?? 0) - js.shots;
  const hits = (s.shotsHit ?? 0) - js.hits;
  const downed = (s.officersDowned ?? 0) + (s.guardsDowned ?? 0) + (s.dronesDowned ?? 0) + (s.helicoptersDowned ?? 0) - js.downed;
  const km = ((state.player.driveDistance ?? 0) - js.distance) / 1000;
  const rep = state.progress.rep - js.rep + REP_FOR.mission(pay);
  return [
    ['TIME', clock(state.time - js.at)],
    ['ACCURACY', shots ? `${Math.round((hits / shots) * 100)}%` : 'NO SHOTS'],
    ['TAKEDOWNS', String(downed)],
    ['DISTANCE', `${km.toFixed(1)} KM`],
    ['MOST HEAT', js.stars ? '★'.repeat(js.stars) : 'CLEAN'],
    ['BEST COMBO', js.combo ? `$${js.combo.toLocaleString('en-US')}` : '—'],
    ['STREET REP', `+${rep.toLocaleString('en-US')}`],
    ['CASH', `+$${pay.toLocaleString('en-US')}`],
  ];
}
