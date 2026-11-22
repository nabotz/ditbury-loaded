// The radar in the corner: a rotating, north-marked map of Ditbury painted once from the city plan
// (districts, streets, buildings, beach and bay), with blips for Andrei, the police, the search
// zone, the safehouse, Charles's yard and mission targets, and the GPS line to the objective. The
// full-screen map reuses the painting.
import { BLOCKS, CITY_HALF, ROAD_HALF, roadCoord, LOT_HALF } from '../world/road-network.js';
import { drawGpsRoute } from './gps-route.js';
import { DISTRICTS } from '../world/districts.js';
import { PIER, DOCK, EAST_SHORE } from '../world/ground.js';

export const MAP_EXTENT = 640; // metres from the centre to the painted edge
const MAP_PX = 1280;
const S = MAP_PX / (MAP_EXTENT * 2); // pixels per metre on the painting

export const toMap = (x, z) => [(x + MAP_EXTENT) * S, (z + MAP_EXTENT) * S];

// Paints the city once: the same canvas feeds the radar and the pause-menu map.
export function paintCityMap(city) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MAP_PX;
  const g = canvas.getContext('2d');
  g.fillStyle = '#2b8fae';
  g.fillRect(0, 0, MAP_PX, MAP_PX);
  const rect = (x0, z0, x1, z1, colour) => {
    const [a, b] = toMap(x0, z0);
    const [c, d] = toMap(x1, z1);
    g.fillStyle = colour;
    g.fillRect(a, b, c - a, d - b);
  };
  rect(-MAP_EXTENT, -MAP_EXTENT, EAST_SHORE, CITY_HALF + ROAD_HALF, '#9db06a');
  rect(-MAP_EXTENT, CITY_HALF + ROAD_HALF, DOCK.x1, DOCK.z1, '#a9a49a');
  rect(0, CITY_HALF + ROAD_HALF, EAST_SHORE, CITY_HALF + 16, '#b98e5e');
  rect(0, CITY_HALF + 16, EAST_SHORE, 548, '#ecd9a6');
  rect(PIER.x0, PIER.z0, PIER.x1, PIER.z1, '#9a7652');
  for (const b of city.blocks) {
    const d = DISTRICTS[b.district];
    rect(b.cx - LOT_HALF - 4, b.cz - LOT_HALF - 4, b.cx + LOT_HALF + 4, b.cz + LOT_HALF + 4, '#d8d4cb');
    rect(b.cx - LOT_HALF, b.cz - LOT_HALF, b.cx + LOT_HALF, b.cz + LOT_HALF, b.ground === '#6fae4f' ? '#79b65a' : d.mapColor);
  }
  for (const box of city.boxes) {
    if (box.y > 3) continue;
    rect(box.x - box.w / 2, box.z - box.d / 2, box.x + box.w / 2, box.z + box.d / 2, 'rgba(40,40,52,0.38)');
  }
  for (let k = 0; k <= BLOCKS; k++) {
    const c = roadCoord(k);
    rect(c - ROAD_HALF, -CITY_HALF - ROAD_HALF, c + ROAD_HALF, CITY_HALF + ROAD_HALF, '#3d4148');
    rect(-CITY_HALF - ROAD_HALF, c - ROAD_HALF, CITY_HALF + ROAD_HALF, c + ROAD_HALF, '#3d4148');
  }
  const s = city.landmarks.ship;
  rect(s.x - s.length / 2, s.z - s.beam / 2, s.x + s.length / 2, s.z + s.beam / 2, '#3a4652');
  return canvas;
}

export const BLIP_STYLE = {
  safehouse: { colour: '#3ddc84', label: 'H', r: 9 },
  yard: { colour: '#ffb02e', label: 'C', r: 9 },
  mission: { colour: '#ffe14d', label: '!', r: 9 },
  target: { colour: '#ff4fd8', label: '★', r: 9 },
  pickup: { colour: '#fff1b8', label: '', r: 5 },
  spray: { colour: '#ff5fa2', label: 'S', r: 9 },
  boat: { colour: '#3ec6e0', label: 'B', r: 9 },
  yacht: { colour: '#ffd23f', label: 'Y', r: 9 },
  // side activities: a Human Taxi fare, DitCab ranks, race starts and checkpoints, Rick's, posters
  fare: { colour: '#7dffb2', label: '$', r: 10 },
  cab: { colour: '#ffc312', label: 'T', r: 8 },
  raceStart: { colour: '#b45cff', label: 'R', r: 9 },
  race: { colour: '#d9a8ff', label: '⚑', r: 10 },
  raceNext: { colour: '#8a5cc0', label: '', r: 6 },
  gunshop: { colour: '#ff7a3d', label: 'G', r: 9 },
  poster: { colour: '#ff9ad5', label: 'P', r: 7 },
  tow: { colour: '#2b6fd6', label: 'K', r: 10 }, // the car Charles's TOW TRUCK favour dropped, keys in
  event: { colour: '#ff9f43', label: '!', r: 11 }, // something happening in the city (systems/city-events.js)
};
// far-off blips of these kinds are left off the radar's rim (the full map shows them all)
const NEAR_ONLY = new Set(['pickup', 'poster', 'raceNext', 'cab', 'gunshop', 'raceStart']);

export function createMinimap(canvas, cityMap) {
  const g = canvas.getContext('2d');
  const size = canvas.width;
  const R = size / 2;
  const zoom = 0.85; // radar pixels per painted pixel: about 150 m to the rim
  return {
    // view: {x, z, yaw, heading, police: [{x, z}], search: {x, z, r} | null, blips: [{x, z, kind}], flash}
    draw(view) {
      g.save();
      g.clearRect(0, 0, size, size);
      g.beginPath();
      g.arc(R, R, R - 3, 0, Math.PI * 2);
      g.clip();
      g.translate(R, R);
      g.rotate(view.yaw + Math.PI);
      g.scale(zoom, zoom);
      const [px, pz] = toMap(view.x, view.z);
      g.drawImage(cityMap, -px, -pz);
      if (view.search) {
        const [sx, sz] = toMap(view.search.x, view.search.z);
        g.fillStyle = view.flash ? 'rgba(255,40,60,0.28)' : 'rgba(60,90,255,0.24)';
        g.strokeStyle = view.flash ? 'rgba(255,60,80,0.9)' : 'rgba(80,120,255,0.9)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(sx - px, sz - pz, view.search.r * S, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      // the GPS line to the objective, along the streets
      drawGpsRoute(g, view.route, (x, z) => { const [mx, mz] = toMap(x, z); return [mx - px, mz - pz]; }, 9);
      g.restore();
      // blips stay upright: place them by rotating their offset, draw unrotated
      const place = (x, z) => {
        const dx = (x - view.x) * S * zoom;
        const dz = (z - view.z) * S * zoom;
        const a = view.yaw + Math.PI;
        let bx = dx * Math.cos(a) - dz * Math.sin(a);
        let bz = dx * Math.sin(a) + dz * Math.cos(a);
        const d = Math.hypot(bx, bz);
        const edge = R - 14;
        const clamped = d > edge;
        if (clamped) { bx *= edge / d; bz *= edge / d; }
        return [R + bx, R + bz, clamped];
      };
      for (const b of view.blips) {
        const [x, y, clamped] = place(b.x, b.z);
        const st = BLIP_STYLE[b.kind];
        if (clamped && NEAR_ONLY.has(b.kind)) continue; // only the ones in radar range
        g.fillStyle = st.colour;
        g.strokeStyle = '#111';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, st.r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#111';
        g.font = 'bold 12px "Trebuchet MS", sans-serif';
        g.textAlign = 'center';
        g.fillText(st.label, x, y + 4);
      }
      for (const cop of view.police) {
        const [x, y] = place(cop.x, cop.z);
        g.fillStyle = (Math.floor(view.time * 6) + (cop.id ?? 0)) % 2 ? '#ff2a3a' : '#2a6bff';
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(x, y, 6, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      // DitburyOS drones: magenta diamonds
      for (const d of view.drones) {
        const [x, y] = place(d.x, d.z);
        g.fillStyle = '#ff4fd8';
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x, y - 8); g.lineTo(x + 7, y); g.lineTo(x, y + 8); g.lineTo(x - 7, y);
        g.closePath();
        g.fill();
        g.stroke();
      }
      // DPD Air One: a big flashing ring with its rotor cross, and the circle its searchlight sweeps
      if (view.helicopter) {
        const [x, y] = place(view.helicopter.x, view.helicopter.z);
        g.strokeStyle = 'rgba(160, 200, 255, 0.55)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x, y, 22, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = Math.floor(view.time * 4) % 2 ? '#ff2a3a' : '#2a6bff';
        g.strokeStyle = '#fff';
        g.beginPath();
        g.arc(x, y, 9, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.beginPath();
        g.moveTo(x - 13, y - 13); g.lineTo(x + 13, y + 13); g.moveTo(x + 13, y - 13); g.lineTo(x - 13, y + 13);
        g.stroke();
      }
      // Andrei: an arrow along his heading
      g.save();
      g.translate(R, R);
      g.rotate(view.yaw - view.heading);
      g.fillStyle = '#ffffff';
      g.strokeStyle = '#111';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -11);
      g.lineTo(8, 8);
      g.lineTo(0, 4);
      g.lineTo(-8, 8);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      // the north marker rides the rim
      const [nx, ny] = place(view.x, view.z - 100000);
      g.fillStyle = '#111';
      g.beginPath();
      g.arc(nx, ny, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.font = 'bold 13px "Trebuchet MS", sans-serif';
      g.textAlign = 'center';
      g.fillText('N', nx, ny + 5);
      g.strokeStyle = 'rgba(0,0,0,0.75)';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(R, R, R - 3, 0, Math.PI * 2);
      g.stroke();
    },
  };
}
