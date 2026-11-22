// The heat, heard: the nearest DPD cruiser with its siren on wails (a two-tone sweep, louder as it
// closes), DPD Air One's rotor thuds overhead at five stars, and DitburyOS drones whine. Each is
// one held voice moved every frame; nothing is heard at all when nobody is looking for Andrei.
import { heldVoice, steer, distanceGain } from './sound-engine.js';

export function createSirenSounds() {
  return { voices: null, t: 0 };
}

export function updateSirenSounds(s, sir, sim, dt) {
  if (!s.ready()) return;
  const { state } = sim;
  const v = (sir.voices ??= {
    wail: heldVoice(s, { type: 'square', freq: 700, filter: 1800 }),
    rotor: heldVoice(s, { noise: true, filter: 220 }),
    drones: heldVoice(s, { type: 'sawtooth', freq: 420, filter: 1500 }),
  });
  sir.t += dt;
  const p = state.player;
  const playing = state.phase === 'play';
  let siren = 0;
  for (const car of sim.police.units) if (car.siren) siren = Math.max(siren, distanceGain(p, car.x, car.z, 220));
  // the wail sweeps up and down twice a second
  const sweep = 0.5 + 0.5 * Math.sin(sir.t * Math.PI * 2 * 1.1);
  steer(s, v.wail, playing ? siren * 0.09 : 0, 620 + sweep * 620);
  const heli = sim.helicopter.list[0];
  const rotor = heli && heli.mode !== 'falling' && playing ? distanceGain(p, heli.x, heli.z, 260) : 0;
  // a rotor is noise pulsed at its blade rate
  const thud = 0.55 + 0.45 * Math.sin(sir.t * Math.PI * 2 * 11);
  steer(s, v.rotor, rotor * 0.5 * thud, 0.6, 160 + thud * 160);
  let drone = 0;
  for (const d of sim.drones.list) if (d.mode !== 'falling') drone = Math.max(drone, distanceGain(p, d.x, d.z, 120));
  steer(s, v.drones, playing ? drone * 0.04 : 0, 410 + Math.sin(sir.t * 9) * 12);
}
