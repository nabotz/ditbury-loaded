// Assembles Ditbury in a three.js scene from one seed: the plan, its collision grid, the sky,
// and every mesh layer. Returns what the game updates each frame (signals, sea, Ferris wheel,
// night glow) and what the simulation needs (the plan and the collision grid).
import { generateCity } from './city-generator.js';
import { createCollisionGrid } from './collision-grid.js';
import { buildBuildingMeshes } from './buildings-mesh.js';
import { buildStreetMeshes } from './streets-mesh.js';
import { buildStreetProps } from './street-props.js';
import { buildBayAndHills } from './bay-and-hills.js';
import { buildBillboards } from './billboards.js';
import { buildLandmarks } from './landmarks.js';
import { buildShopSigns } from './shop-signs.js';
import { buildNeonSigns } from './neon-signs.js';
import { buildMarina } from './marina.js';
import { buildLaunchStage } from './launch-stage.js';
import { buildDitburyCore } from './ditburyos-core.js';
import { buildActivityProps } from './activity-props.js';
import { createDayNight } from '../render/day-night.js';

export function buildCityScene(scene, renderer, seed) {
  const city = generateCity(seed);
  const collision = createCollisionGrid(city);
  const sky = createDayNight(scene, renderer);
  sky.update(17.5, { x: 0, z: 0 });
  const layers = {
    buildings: buildBuildingMeshes(city),
    streets: { group: buildStreetMeshes(city) },
    props: buildStreetProps(city),
    bay: buildBayAndHills(city),
    billboards: buildBillboards(city),
    landmarks: buildLandmarks(city),
    signs: buildShopSigns(city),
    neonSigns: buildNeonSigns(city),
    marina: buildMarina(city),
    launch: buildLaunchStage(),
    core: buildDitburyCore(city.landmarks.core),
    activities: buildActivityProps(city),
  };
  for (const layer of Object.values(layers)) scene.add(layer.group);
  let lastSignalUpdate = -1;
  let lastGlow = -1;

  return {
    city,
    collision,
    sky,
    // Per rendered frame: light for the hour, animated water and wheel, signal lamps at 5 Hz.
    update(simTime, hour, focus) {
      sky.update(hour, focus);
      layers.bay.update(simTime, sky);
      layers.landmarks.update(simTime);
      if (Math.abs(simTime - lastSignalUpdate) > 0.2) {
        lastSignalUpdate = simTime;
        layers.props.updateSignals(simTime);
      }
      if (Math.abs(sky.glow - lastGlow) > 0.01) {
        lastGlow = sky.glow;
        layers.buildings.setNightGlow(sky.glow);
        layers.props.setNightGlow(sky.glow);
        layers.billboards.setNightGlow(sky.glow);
        layers.landmarks.setNightGlow(sky.glow);
        layers.signs.setNightGlow(sky.glow);
        layers.neonSigns.setNightGlow(sky.glow);
        layers.marina.setNightGlow(sky.glow);
        layers.launch.setNightGlow(sky.glow);
        layers.core.setNightGlow(sky.glow);
        layers.activities.setNightGlow(sky.glow);
      }
    },
    // what the story has done to the city's looks: the launch wall crashed after LIVE FIRE, every
    // billboard on Preston's leaked chat after OPEN SOURCE, the DitburyOS core dark after KILL SWITCH
    showStory({ launchCrashed, leaked, coreDead, humanTaxi }) {
      layers.launch.setCrashed(launchCrashed);
      layers.billboards.setLeaked(leaked);
      layers.core.setDead(coreDead);
      layers.activities.setHumanTaxi(humanTaxi);
    },
    // the Preston posters Andrei has torn down show as scraps and a tag
    showPosters(tornIds) { layers.activities.setTorn(tornIds); },
    // the DPD's WANTED notice for his car on the billboards (systems/heat-memory.js), or none
    showWantedNotice(notice) { layers.billboards.setWantedNotice(notice ?? null); },
  };
}
