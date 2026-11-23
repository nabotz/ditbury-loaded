// How Ditbury's passers-by dress: the city's palette of skin, hair, tops, trousers and shoes, and
// a look drawn from it for each new pedestrian. The draws are the same as they have always been,
// so a seeded street keeps its crowd; figure, hair style, sleeves, a skirt, a beard or stubble
// are read off the digits of the build and height already drawn.

const SKIN = ['#f1c7a3', '#d9a27c', '#b97a52', '#8d5a3b', '#5e3b26', '#e6b48f'];
const HAIR = ['#1d1612', '#3b2516', '#6b4423', '#a8763d', '#d9c38a', '#9a9a9a', '#121212'];
const TOPS = ['#e85d4a', '#3b7dd8', '#f2c14e', '#ffffff', '#2fb38e', '#e86fa6', '#7a5cc7', '#ff8c42', '#4ad0e0', '#f0f0e0', '#333a44'];
const BOTTOMS = ['#2c3e5c', '#3d3d3d', '#c9b48a', '#5a6e3a', '#1e2a3a', '#e8e1d0', '#7a4a3a'];
const SHOES = ['#f5f5f5', '#222222', '#8b5a2b', '#d94f4f', '#3a6fd9'];
const HAIR_BROAD = ['short', 'short', 'buzz', 'curls', 'swept'];
const HAIR_NARROW = ['bob', 'long', 'bun', 'long', 'curls'];

export function randomLook(rng) {
  const top = rng.pick(TOPS);
  const look = {
    skin: rng.pick(SKIN), hair: rng.pick(HAIR), top, under: top, bottom: rng.pick(BOTTOMS), shoes: rng.pick(SHOES),
    jacket: rng.chance(0.2), cap: rng.chance(0.2) ? rng.pick(TOPS) : null, shorts: rng.chance(0.35), bald: rng.chance(0.1),
    build: rng.range(0.92, 1.08), height: rng.range(0.93, 1.06),
  };
  const digit = (v, n) => Math.floor(((v * 9973) % 1) * n);
  look.figure = digit(look.height, 100) < 45 ? 1 : 0;
  look.hairStyle = (look.figure ? HAIR_NARROW : HAIR_BROAD)[digit(look.build, 5)];
  look.sleeves = look.shorts || digit(look.build * look.height, 3) === 0 ? 'short' : 'long';
  if (look.figure) {
    look.bald = false;
    look.build *= 0.95;
    if (!look.shorts && digit(look.height * 3.7, 10) < 3) look.skirt = 'knee';
  } else if (digit(look.height * 5.3, 10) < 2) {
    look.beard = look.hair;
  } else if (digit(look.height * 5.3, 10) < 4) {
    look.stubble = true;
  }
  if (look.jacket && digit(look.build * 2.9, 3) === 0) look.bomber = true;
  return look;
}
