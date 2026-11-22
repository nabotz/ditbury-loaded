// PRESTON POSTERS: 24 paper posters of Preston Maddox ("TRUST THE ALGORITHM") pasted on street
// walls across all five districts. Walk up to one and press E to tear it down: $150 each, REP,
// and a milestone every six; all 24 pays the "Poster Child" bonus. The plan is drawn from the
// city's own buildings (the wall nearest a sidewalk in 24 chosen blocks), without random numbers,
// so the posters are always on the same walls for the same seed.
import { LOT_HALF, CURB_HEIGHT, blockCentre } from '../world/road-network.js';
import { blockDistrict } from '../world/districts.js';
import { emit } from '../core/game-state.js';
import { receiveText } from '../story/phone.js';
import { addRep, REP_FOR } from '../systems/progression.js';

export const POSTERS = { reach: 2.3, pay: 150, milestone: 6, bonus: 5000, radar: 70 };

// One block per poster, spread over every district.
const POSTER_BLOCKS = [
  [0, 1], [1, 0], [1, 3], [2, 2], [0, 4], [3, 2], // Old Ditbury
  [7, 0], [8, 2], [9, 1], [6, 1], // Palm Heights
  [4, 3], [6, 4], [5, 3], [3, 5], [6, 5], // Downtown
  [0, 7], [1, 8], [3, 8], [0, 9], // Harborside
  [6, 7], [7, 8], [8, 9], [9, 7], [5, 9], // Sunpier Beach
];

const FACES = [
  { side: 'north', nx: 0, nz: -1 }, { side: 'south', nx: 0, nz: 1 },
  { side: 'west', nx: -1, nz: 0 }, { side: 'east', nx: 1, nz: 0 },
];

// The wall in block (i, j) closest to its sidewalk, wide and tall enough for a poster. Palm
// Heights' villas stand back behind their hedges, so a wall up to 18 m in will do there.
function wallFor(city, i, j) {
  return wallWithin(city, i, j, 6) ?? wallWithin(city, i, j, 18);
}

function wallWithin(city, i, j, maxGap) {
  const cx = blockCentre(i);
  const cz = blockCentre(j);
  let best = null;
  for (const b of city.boxes) {
    if (b.y > 3 || b.h < 3 || Math.abs(b.x - cx) > LOT_HALF || Math.abs(b.z - cz) > LOT_HALF) continue;
    for (const f of FACES) {
      const width = f.nx ? b.d : b.w;
      if (width < 4) continue;
      const faceAt = f.nx ? b.x + f.nx * b.w / 2 : b.z + f.nz * b.d / 2;
      const edge = f.nx ? cx + f.nx * LOT_HALF : cz + f.nz * LOT_HALF;
      const gap = (edge - faceAt) * (f.nx || f.nz);
      if (gap < -0.1 || gap > maxGap) continue;
      if (!best || gap < best.gap) best = { b, f, gap };
    }
  }
  if (!best) return null;
  const { b, f } = best;
  const x = f.nx ? b.x + f.nx * (b.w / 2 + 0.05) : b.x;
  const z = f.nz ? b.z + f.nz * (b.d / 2 + 0.05) : b.z;
  return { x, z, y: CURB_HEIGHT + 1.75, nx: f.nx, nz: f.nz, face: Math.atan2(f.nx, f.nz) };
}

export function planPosters(city) {
  const list = [];
  POSTER_BLOCKS.forEach(([i, j], n) => {
    const wall = wallFor(city, i, j);
    if (wall) list.push({ id: n, ...wall, district: blockDistrict(i, j).name, design: n % 3 });
  });
  return list;
}

export function createPosters(city) {
  return { list: planPosters(city) };
}

// Where Andrei stands to tear one down: a step out from the wall.
export const posterFoot = (poster) => ({ x: poster.x + poster.nx * 1.1, z: poster.z + poster.nz * 1.1 });

export function posterInReach(sim) {
  const { state } = sim;
  const p = state.player;
  if (p.mode !== 'foot' || p.dying > 0) return null;
  for (const poster of sim.activities.posters.list) {
    if (state.progress.posters.includes(poster.id)) continue;
    const at = posterFoot(poster);
    if (Math.hypot(p.x - at.x, p.z - at.z) < POSTERS.reach) return poster;
  }
  return null;
}

export function stepPrestonPosters(sim, input, claimed) {
  const { state } = sim;
  const poster = posterInReach(sim);
  if (!poster || claimed || !input.tapped('interact')) return false;
  const pr = state.progress;
  pr.posters.push(poster.id);
  state.money += POSTERS.pay;
  addRep(state, REP_FOR.poster, 'poster');
  const done = pr.posters.length;
  const of = sim.activities.posters.list.length;
  emit(state, 'posterTorn', { done, of, district: poster.district, pay: POSTERS.pay });
  if (done === 1) receiveText(state.phone, 'CHARLES', `You tore down a Preston! $${POSTERS.pay} from me for every one. There are ${of} around town. His face is bad for business.`, state.time);
  else if (done === of) {
    state.money += POSTERS.bonus;
    addRep(state, REP_FOR.allPosters, 'posters');
    receiveText(state.phone, 'CHARLES', `All ${of} posters! Poster Child bonus: $${POSTERS.bonus.toLocaleString('en-US')}. Ditbury can see the walls again.`, state.time);
  } else if (done % POSTERS.milestone === 0) {
    receiveText(state.phone, 'CHARLES', `${done} of ${of} Prestons down. Somebody at HYPERFLOP is ordering more glue.`, state.time);
  }
  return true;
}

// Posters still up within radar range: small 'P' blips, so a hunt is possible.
export function posterBlips(sim) {
  const { state } = sim;
  const p = state.player;
  const out = [];
  for (const poster of sim.activities.posters.list) {
    if (state.progress.posters.includes(poster.id)) continue;
    if (Math.abs(poster.x - p.x) < POSTERS.radar && Math.abs(poster.z - p.z) < POSTERS.radar) out.push({ x: poster.x, z: poster.z, kind: 'poster' });
  }
  return out;
}
