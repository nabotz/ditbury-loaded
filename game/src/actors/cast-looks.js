// What the cast wears: Andrei, the DPD, MADDOX SECURE, Charles, Preston Maddox and his party
// guests. A look is plain data; actors/humanoid-model.js and actors/head-model.js turn it into a
// body. Passers-by are dressed in actors/passer-by-looks.js.

// Andrei: dark curls, stubble, a teal bomber jacket over a white tee, dark jeans, white trainers.
export const ANDREI_LOOK = { skin: '#c98d66', hair: '#1a120d', hairStyle: 'curls', top: '#1f8a8c', under: '#f4f1ea', bottom: '#1f2a3d', shoes: '#f2f2f2', jacket: true, bomber: true, stubble: true };
// The DPD: navy shirt and trousers, a peaked cap, the badge and the duty belt.
export const COP_LOOK = { skin: '#d9a27c', hair: '#2a1d14', hairStyle: 'short', top: '#1b2f5e', under: '#1b2f5e', bottom: '#14213d', shoes: '#111111', cap: '#14213d', capStyle: 'police', badge: true };
// MADDOX SECURE: black suit, white shirt and black tie, dark glasses and an earpiece, a grey buzz cut.
export const GUARD_LOOK = { skin: '#b97a52', hair: '#3d3d3d', hairStyle: 'buzz', top: '#15171c', under: '#f4f4f4', bottom: '#15171c', shoes: '#0b0b0b', jacket: true, lapels: true, tie: '#0b0c0f', shades: true, build: 1.12, height: 1.04 };
// Charles: a grey beard and grey hair under an orange tow-yard cap, an orange work jacket over a dark shirt.
export const CHARLES_LOOK = { skin: '#8d5a3b', hair: '#9a9a9a', hairStyle: 'short', beard: '#a3a3a0', top: '#e8892b', under: '#2f3338', bottom: '#2c3e5c', shoes: '#3a2a1e', jacket: true, cap: '#e8892b', build: 1.08 };
// Preston Maddox: tan, a silver swoop of hair, a grey fleece vest over a white shirt, chinos, white trainers.
export const MADDOX_LOOK = { skin: '#e0a27a', hair: '#d7dbe0', hairStyle: 'swept', top: '#5c6f8a', under: '#f4f6f8', bottom: '#c9b48a', shoes: '#f5f5f5', jacket: true, vest: true, height: 1.03 };

// GOLDEN PARACHUTE's guests: black tie with a bow tie, or a long gown in one colour.
const PARTY_SKIN = ['#f1c7a3', '#d9a27c', '#b97a52', '#8d5a3b', '#5e3b26', '#e6b48f'];
const PARTY_HAIR = ['#1d1612', '#3b2516', '#6b4423', '#a8763d', '#d9c38a', '#9a9a9a', '#121212'];
export function partyLook(i) {
  const skin = PARTY_SKIN[(i * 3) % PARTY_SKIN.length];
  const hair = PARTY_HAIR[(i * 5) % PARTY_HAIR.length];
  if (i % 2 === 0) return { skin, hair, hairStyle: i % 4 ? 'swept' : 'short', top: '#121216', under: '#f4f4f4', bottom: '#121216', shoes: '#0b0b0b', jacket: true, lapels: true, bowtie: '#0b0b0b' };
  const gown = ['#b0123a', '#d9a520', '#0f6f73', '#6a2bb5'][(i >> 1) % 4];
  return { skin, hair, hairStyle: (i >> 1) % 2 ? 'bun' : 'long', top: gown, under: gown, bottom: gown, shoes: gown, skirt: 'gown', sleeves: 'short', figure: 1, build: 0.94 };
}
