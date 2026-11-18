// After each simulation step, the scene catches up with the state: Andrei's body, every car,
// the crowd, police officers, signals, sky and water. Nothing here changes the simulation.
import { syncAndreiBody } from '../player/andrei.js';
import { syncCrowd } from '../ai/pedestrians.js';
import { syncPolice } from '../ai/police.js';

export function syncScene(sim, andrei) {
  const { state, fleet, crowd, police, world } = sim;
  const p = state.player;
  syncAndreiBody(andrei, p, state.time);
  fleet.sync(state.time, p);
  syncCrowd(crowd, state.time, p);
  syncPolice(police, state.time);
  world.update(state.time, state.hour, p);
}
