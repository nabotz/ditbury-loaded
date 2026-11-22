// The full-screen city map (M): the painted plan of Ditbury with its five districts named, the
// safehouse, Charles's yard, police units, the search zone and Andrei, plus a legend.
import { toMap, MAP_EXTENT, BLIP_STYLE } from './minimap.js';
import { DISTRICT_LIST } from '../world/districts.js';
import { blockCentre } from '../world/road-network.js';

const LEGEND = [
  ['#ffffff', 'You (Andrei)'],
  ['#3ddc84', "H · Andrei's flat (save)"],
  ['#ffb02e', "C · Charles's yard: workshop, export drop"],
  ['#ffe14d', '! · Next job (start ring)'],
  ['#ff4fd8', '★ · Where the job needs you'],
  ['#ff5fa2', 'S · SprayDay Auto Paint ($150 respray)'],
  ['#ff7a3d', "G · Ricochet Rick's gun shop"],
  ['#b45cff', 'R · Street race start'],
  ['#ffc312', 'T · DitCab rank (Human Taxi)'],
  ['#7dffb2', '$ · Human Taxi fare'],
  ['#fff1b8', 'Guns, rounds and vests'],
  ['#ff2a3a', 'DPD units'],
];

export function createCityMap(root, cityMap) {
  const el = document.createElement('div');
  el.className = 'city-map';
  el.innerHTML = `<canvas width="760" height="760"></canvas><div class="map-side"><h2>DITBURY</h2><div class="map-sub">Pop. 2.1 million, 40% of them robots</div><ul></ul><div class="map-hint">M or Esc to close</div></div>`;
  root.appendChild(el);
  const canvas = el.querySelector('canvas');
  const g = canvas.getContext('2d');
  el.querySelector('ul').innerHTML = LEGEND.map(([c, t]) => `<li><i style="background:${c}"></i>${t}</li>`).join('');
  const scale = canvas.width / (MAP_EXTENT * 2);
  const pos = (x, z) => toMap(x, z).map((v) => v * (canvas.width / cityMap.width));
  return {
    // view: { player: {x, z, heading}, police: [{x, z}], search, blips: [{x, z, kind}] }
    open(view) {
      g.drawImage(cityMap, 0, 0, canvas.width, canvas.height);
      if (view.search) {
        const [sx, sz] = pos(view.search.x, view.search.z);
        g.fillStyle = 'rgba(255,40,60,0.25)';
        g.beginPath();
        g.arc(sx, sz, view.search.r * scale, 0, Math.PI * 2);
        g.fill();
      }
      g.textAlign = 'center';
      for (const d of DISTRICT_LIST) {
        const [x, y] = pos(blockCentre(d.seat[0] - 0.5), blockCentre(d.seat[1] - 0.5));
        g.font = 'bold 26px Impact, sans-serif';
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(0,0,0,0.75)';
        g.strokeText(d.name.toUpperCase(), x, y);
        g.fillStyle = '#fff6e0';
        g.fillText(d.name.toUpperCase(), x, y);
      }
      g.font = 'italic bold 18px "Trebuchet MS", sans-serif';
      g.fillStyle = '#e8fbff';
      const [bx, by] = pos(-240, 600);
      g.fillText('DITBURY BAY', bx, by);
      const dot = (x, z, colour, label, r = 11) => {
        const [px, py] = pos(x, z);
        g.fillStyle = colour;
        g.strokeStyle = '#111';
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(px, py, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        if (label) { g.fillStyle = '#111'; g.font = 'bold 14px "Trebuchet MS", sans-serif'; g.fillText(label, px, py + 5); }
      };
      for (const b of view.blips) {
        const st = BLIP_STYLE[b.kind];
        dot(b.x, b.z, st.colour, st.label, st.r + 2);
        if (!b.label) continue;
        // a job's blip carries its title, e.g. "! COLD START"
        const [lx, ly] = pos(b.x, b.z);
        g.font = 'bold 20px Impact, sans-serif';
        g.lineWidth = 5;
        g.strokeStyle = 'rgba(0,0,0,0.85)';
        g.strokeText(b.label, lx, ly - 18);
        g.fillStyle = st.colour;
        g.fillText(b.label, lx, ly - 18);
      }
      for (const c of view.police) dot(c.x, c.z, '#ff2a3a', '', 6);
      const [px, py] = pos(view.player.x, view.player.z);
      g.save();
      g.translate(px, py);
      g.rotate(Math.PI - view.player.heading);
      g.fillStyle = '#fff';
      g.strokeStyle = '#111';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      el.classList.add('show');
    },
    close() { el.classList.remove('show'); },
    get visible() { return el.classList.contains('show'); },
  };
}
