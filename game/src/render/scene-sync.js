// After each simulation step, the scene catches up with the state: Andrei's body, every car,
// the crowd, police officers, guns in hands and on the ground, tracers, signals, sky and water.
// Nothing here changes the simulation.
import { syncAndreiBody } from '../player/andrei.js';
import { syncCrowd } from '../ai/pedestrians.js';
import { syncPolice } from '../ai/police.js';
import { syncSecurity } from '../ai/private-security.js';

// `art` holds the scene-side pieces: { andrei, weapons, effects, drones }.
export function syncScene(sim, art) {
  const { state, fleet, crowd, police, world } = sim;
  const p = state.player;
  syncAndreiBody(art.andrei, p, state.time);
  fleet.sync(state.time, p);
  syncCrowd(crowd, state.time, p);
  syncPolice(police, state.time);
  syncSecurity(sim.security, state.time);
  art.weapons.sync(sim, art.andrei, state.time);
  art.effects.update(state);
  art.drones.sync(sim.drones.list, state.time, p, world.sky.glow);
  art.helicopter.sync(sim.helicopter.list[0], state.time, p, world.sky.glow);
  art.spikeStrips.sync(sim.roadblocks.list);
  world.update(state.time, state.hour, p);
}
