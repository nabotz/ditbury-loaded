// Who wears what in Ditbury: the colours a passer-by is dressed from, and the fixed looks of the
// cast (Andrei, the DPD, MADDOX SECURE, Charles, Preston Maddox and his party guests). A look is
// plain data; actors/humanoid-model.js turns it into a body.

const SKIN = ['#f1c7a3', '#d9a27c', '#b97a52', '#8d5a3b', '#5e3b26', '#e6b48f'];
const HAIR = ['#1d1612', '#3b2516', '#6b4423', '#a8763d', '#d9c38a', '#9a9a9a', '#121212'];
const TOPS = ['#e85d4a', '#3b7dd8', '#f2c14e', '#ffffff', '#2fb38e', '#e86fa6', '#7a5cc7', '#ff8c42', '#4ad0e0', '#f0f0e0', '#333a44'];
const BOTTOMS = ['#2c3e5c', '#3d3d3d', '#c9b48a', '#5a6e3a', '#1e2a3a', '#e8e1d0', '#7a4a3a'];
const SHOES = ['#f5f5f5', '#222222', '#8b5a2b', '#d94f4f', '#3a6fd9'];

// Andrei: dark curly hair, stubble, teal bomber jacket over a white tee, dark jeans, white sneakers.
export const ANDREI_LOOK = { skin: '#c98d66', hair: '#1a120d', top: '#1f8a8c', under: '#f4f1ea', bottom: '#1f2a3d', shoes: '#f2f2f2', jacket: true, stubble: true };
// The DPD: navy uniform and cap, a badge.
export const COP_LOOK = { skin: '#d9a27c', hair: '#2a1d14', top: '#1b2f5e', under: '#1b2f5e', bottom: '#14213d', shoes: '#111111', cap: '#14213d', badge: true };
// MADDOX SECURE: black suit, white shirt, dark glasses, a grey buzz cut.
export const GUARD_LOOK = { skin: '#b97a52', hair: '#3d3d3d', top: '#15171c', under: '#f4f4f4', bottom: '#15171c', shoes: '#0b0b0b', jacket: true, shades: true, build: 1.12, height: 1.04 };
// Charles: grey hair under an orange tow-yard cap, an orange work jacket over a dark shirt.
export const CHARLES_LOOK = { skin: '#8d5a3b', hair: '#9a9a9a', top: '#e8892b', under: '#2f3338', bottom: '#2c3e5c', shoes: '#3a2a1e', jacket: true, cap: '#e8892b', build: 1.08 };
// Preston Maddox: tan, a silver swoop of hair, a grey fleece vest over a white shirt, chinos.
export const MADDOX_LOOK = { skin: '#e0a27a', hair: '#d7dbe0', top: '#5c6f8a', under: '#f4f6f8', bottom: '#c9b48a', shoes: '#f5f5f5', jacket: true, vest: true, height: 1.03 };

// GOLDEN PARACHUTE's guests: black tie, or a long gown in one colour.
export function partyLook(i) {
  const skin = SKIN[(i * 3) % SKIN.length];
  const hair = HAIR[(i * 5) % HAIR.length];
  if (i % 2 === 0) return { skin, hair, top: '#121216', under: '#f4f4f4', bottom: '#121216', shoes: '#0b0b0b', jacket: true };
  const gown = ['#b0123a', '#d9a520', '#0f6f73', '#6a2bb5'][(i >> 1) % 4];
  return { skin, hair, top: gown, under: gown, bottom: gown, shoes: gown, build: 0.94 };
}

// A passer-by, dressed from the city's palette.
export function randomLook(rng) {
  const top = rng.pick(TOPS);
  return {
    skin: rng.pick(SKIN), hair: rng.pick(HAIR), top, under: top, bottom: rng.pick(BOTTOMS), shoes: rng.pick(SHOES),
    jacket: rng.chance(0.2), cap: rng.chance(0.2) ? rng.pick(TOPS) : null, shorts: rng.chance(0.35), bald: rng.chance(0.1),
    build: rng.range(0.92, 1.08), height: rng.range(0.93, 1.06),
  };
}
