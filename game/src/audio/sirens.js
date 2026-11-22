// The heat, heard: the nearest DPD cruiser with its siren on wails (a recorded siren loop, louder
// and brighter as it closes, a shade higher while it comes at Andrei and lower as it falls back),
// DPD Air One's rotor thuds overhead at five stars, and DitburyOS drones whine. Each is one loop
// moved every frame; nothing is heard at all when nobody is looking for Andrei.
import { distanceGain } from './sound-engine.js';
import { loopVoice, steerLoop } from './sample-bank.js';

export function createSirenSounds() {
  return { voices: null, lastSirenDist: null };
}

// A rough Doppler: closing at `closing` m/s raises the pitch, pulling away lowers it.
const doppler = (closing) => 1 + Math.max(-0.08, Math.min(0.08, closing / 340));

export function updateSirenSounds(s, sir, sim, dt) {
  if (!s.ready()) return;
  const { state } = sim;
  const v = (sir.voices ??= { wail: loopVoice('siren'), rotor: loopVoice('rotor'), drones: loopVoice('drone-hum') });
  const p = state.player;
  const playing = state.phase === 'play';
  let siren = 0;
  let nearest = Infinity;
  for (const car of sim.police.units) {
    if (!car.siren) continue;
    siren = Math.max(siren, distanceGain(p, car.x, car.z, 220));
    nearest = Math.min(nearest, Math.hypot(car.x - p.x, car.z - p.z));
  }
  const closing = sir.lastSirenDist !== null && Number.isFinite(nearest) && dt > 0 ? (sir.lastSirenDist - nearest) / dt : 0;
  sir.lastSirenDist = Number.isFinite(nearest) ? nearest : null;
  steerLoop(s, v.wail, playing ? siren * 0.32 : 0, doppler(closing), 1500 + siren * 9000);
  const heli = sim.helicopter.list[0];
  const rotor = heli && heli.mode !== 'falling' && playing ? distanceGain(p, heli.x, heli.z, 260) : 0;
  steerLoop(s, v.rotor, rotor * 0.6, 1, 600 + rotor * 6000);
  let drone = 0;
  for (const d of sim.drones.list) if (d.mode !== 'falling') drone = Math.max(drone, distanceGain(p, d.x, d.z, 120));
  steerLoop(s, v.drones, playing ? drone * 0.25 : 0, 1, 2000 + drone * 10000);
}
