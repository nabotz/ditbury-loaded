// Heat memory: the DPD does not forget a car. When a chase reaches three stars, the car Andrei is
// driving goes up on every third billboard in the city as a DPD WANTED notice (its colour, model
// and plate, a reward, "the driver: described as rated 4.99"), and it stays up after the stars are
// gone. A respray at SprayDay changes the colour and the plates, and the notice comes down. The
// feed says when it goes up and when it comes down.
import { emit } from '../core/game-state.js';

const HEAT_FOR_NOTICE = 3;

// A colour's name, from its hex: near enough for a police notice.
export function colourName(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  if (max - min < 0.12) return light > 0.8 ? 'WHITE' : light > 0.45 ? 'SILVER' : 'BLACK';
  let h;
  if (max === r) h = ((g - b) / (max - min) + 6) % 6;
  else if (max === g) h = (b - r) / (max - min) + 2;
  else h = (r - g) / (max - min) + 4;
  const names = ['RED', 'ORANGE', 'YELLOW', 'LIME', 'GREEN', 'TEAL', 'CYAN', 'BLUE', 'BLUE', 'PURPLE', 'PINK', 'RED'];
  return names[Math.floor(h * 2) % 12];
}

// The plate the DPD has on file for a car.
export const plateOf = (car) => `DTB ${(car.id * 37) % 900 + 100}-${String.fromCharCode(65 + (car.id % 26))}`;

export function stepHeatMemory(sim) {
  const { state } = sim;
  const p = state.player;
  const notice = state.wantedNotice;
  if (state.wanted.stars >= HEAT_FOR_NOTICE && p.mode === 'car' && !p.car.spec.boat && notice?.car !== p.car) {
    const car = p.car;
    state.wantedNotice = { car, paint: car.paint, model: car.spec.name.toUpperCase(), colour: colourName(car.paint), plate: plateOf(car), reward: 1000 * state.wanted.stars, at: state.time };
    emit(state, 'wantedNotice', { text: `${state.wantedNotice.colour} ${state.wantedNotice.model} · ${state.wantedNotice.plate}` });
  }
  for (const e of state.events) {
    if (e.type === 'resprayed' && state.wantedNotice?.car === e.car) {
      state.wantedNotice = null;
      emit(state, 'wantedNoticeDown', {});
    }
  }
}
