// The full-screen city map (M). On the painted plan of Ditbury: the five districts named, each with
// how many of Preston's posters still hang there; the eight story jobs as numbered markers where
// they happen (green and ticked when done, yellow for the next one, magenta for the one under way);
// the side activities' places; the GPS route to the objective; the DPD and the search zone; Andrei.
// Beside it: STORY n/8 and the share of the city done, the job list, the activity tally and a
// legend.
import { toMap, MAP_EXTENT, BLIP_STYLE } from './minimap.js';
import { drawGpsRoute, roadDistance } from './gps-route.js';
import { DISTRICT_LIST, districtAt } from '../world/districts.js';
import { blockCentre } from '../world/road-network.js';
import { MISSIONS, STORY_LENGTH } from '../missions/index.js';

const LEGEND = [
  ['#3ddc84', 'H', "Andrei's flat · save"],
  ['#ffb02e', 'C', "Charles's yard"],
  ['#ffe14d', '!', 'Next job starts'],
  ['#ff4fd8', '★', 'Objective'],
  ['#ff5fa2', 'S', 'SprayDay respray'],
  ['#ff7a3d', 'G', "Ricochet Rick's"],
  ['#b45cff', 'R', 'Street race'],
  ['#ffc312', 'T', 'DitCab rank'],
  ['#3ec6e0', 'B', 'Speedboats'],
  ['#ffd23f', 'Y', 'GOLDEN PARACHUTE'],
  ['#ff9f43', '!', 'Happening now'],
  ['#ff2a3a', '', 'DPD units'],
  ['#ffe14d', '—', 'GPS route'],
];

const SIZE = 720;

export function createCityMap(root, cityMap, city) {
  const el = document.createElement('div');
  el.className = 'city-map';
  el.innerHTML = `<canvas width="${SIZE}" height="${SIZE}"></canvas>
<div class="map-side"><h2>DITBURY</h2><div class="map-complete"></div><div class="map-bar"><i></i></div>
<ol class="map-jobs"></ol><div class="map-acts"></div>
<ul class="map-legend">${LEGEND.map(([c, l, t]) => `<li><i style="background:${c}">${l}</i>${t}</li>`).join('')}</ul>
<div class="map-hint">M or Esc to close</div></div>`;
  root.appendChild(el);
  const canvas = el.querySelector('canvas');
  const g = canvas.getContext('2d');
  const side = { complete: el.querySelector('.map-complete'), bar: el.querySelector('.map-bar i'), jobs: el.querySelector('.map-jobs'), acts: el.querySelector('.map-acts') };
  const scale = SIZE / (MAP_EXTENT * 2);
  const pos = (x, z) => toMap(x, z).map((v) => v * (SIZE / cityMap.width));
  // where each job happens, worked out once from the city plan
  const scenes = MISSIONS.map((m) => ({ id: m.id, number: m.number, title: m.title, place: m.scene.place, ...pickXZ(m.scene.at(city)) }));

  const label = (text, x, y, font, fill, stroke = 'rgba(0,0,0,0.85)', width = 5) => {
    g.font = font;
    g.lineWidth = width;
    g.strokeStyle = stroke;
    g.strokeText(text, x, y);
    g.fillStyle = fill;
    g.fillText(text, x, y);
  };
  const disc = (px, py, colour, r) => {
    g.fillStyle = colour;
    g.strokeStyle = '#111';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  };
  const dot = (x, z, colour, text, r = 11) => {
    const [px, py] = pos(x, z);
    disc(px, py, colour, r);
    if (text) { g.fillStyle = '#111'; g.font = 'bold 14px "Trebuchet MS", sans-serif'; g.fillText(text, px, py + 5); }
  };

  // the districts: name on a pill of the district's colour, posters still up underneath
  function districts(posters) {
    for (const d of DISTRICT_LIST) {
      const [x, y] = pos(blockCentre(d.seat[0] - 0.5), blockCentre(d.seat[1] - 0.5));
      const name = d.name.toUpperCase();
      g.font = '24px Impact, sans-serif';
      const w = g.measureText(name).width + 18;
      g.fillStyle = 'rgba(10, 14, 24, 0.72)';
      g.fillRect(x - w / 2, y - 22, w, 30);
      g.fillStyle = d.mapColor;
      g.fillRect(x - w / 2, y + 6, w, 4);
      label(name, x, y, '24px Impact, sans-serif', '#fff6e0', 'rgba(0,0,0,0)', 0);
      const here = posters.filter((p) => p.district === d.name);
      if (here.length) label(`POSTERS ${here.filter((p) => p.torn).length}/${here.length}`, x, y + 26, 'bold 14px "Trebuchet MS", sans-serif', '#ff9ad5', 'rgba(0,0,0,0.85)', 4);
    }
  }

  // the eight jobs: done ✓ (green), the next (yellow, with its title), under way (magenta). Two
  // jobs at one place (the tower, twice) sit side by side, a thin line to the true spot.
  function jobMarkers(view) {
    const placed = [];
    for (const s of scenes) {
      const done = view.done.includes(s.id);
      const now = view.active === s.id;
      const next = !now && view.next === s.id;
      const colour = now ? '#ff4fd8' : done ? '#3ddc84' : next ? '#ffe14d' : '#5d6672';
      let [px, py] = pos(s.x, s.z);
      const [tx, ty] = [px, py];
      while (placed.some(([qx, qy]) => Math.hypot(qx - px, qy - py) < 30)) { px += 24; py += 18; }
      placed.push([px, py]);
      if (px !== tx) {
        g.strokeStyle = 'rgba(255,255,255,0.8)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(tx, ty); g.lineTo(px, py);
        g.stroke();
      }
      if (now || next) {
        g.strokeStyle = colour;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(px, py, 21, 0, Math.PI * 2);
        g.stroke();
      }
      disc(px, py, colour, now || next ? 15 : 13);
      g.fillStyle = done || now || next ? '#111' : '#e8eef5';
      g.font = '18px Impact, sans-serif';
      g.fillText(String(s.number), px, py + 6.5);
      if (done) label('✓', px + 13, py - 9, 'bold 16px "Trebuchet MS", sans-serif', '#3ddc84', '#111', 4);
      if (now || next) label(`${s.number} · ${s.title}`, px, py - 26, '19px Impact, sans-serif', colour);
    }
  }

  function arrow(p) {
    const [px, py] = pos(p.x, p.z);
    g.save();
    g.translate(px, py);
    g.rotate(Math.PI - p.heading);
    g.fillStyle = '#fff';
    g.strokeStyle = '#111';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -15); g.lineTo(11, 11); g.lineTo(0, 5); g.lineTo(-11, 11); g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  function sidePanel(view) {
    const c = view.completion;
    const where = districtAt(view.player.x, view.player.z).name.toUpperCase();
    side.complete.innerHTML = `<b>${c.percent.toFixed(1)}%</b> COMPLETE · STORY ${view.done.length}/${STORY_LENGTH}<span>YOU ARE IN ${where}${view.route ? ` · GPS ${roadDistance(view.route.metres)}` : ''}</span>`;
    side.bar.style.width = `${c.percent}%`;
    side.jobs.innerHTML = scenes.map((s) => {
      const cls = view.active === s.id ? 'now' : view.done.includes(s.id) ? 'done' : view.next === s.id ? 'next' : 'locked';
      const tag = cls === 'done' ? 'DONE' : cls === 'now' ? 'UNDER WAY' : cls === 'next' ? 'NEXT' : '';
      return `<li class="${cls}"><i>${s.number}</i><b>${s.title}</b><span>${s.place}</span><em>${tag}</em></li>`;
    }).join('');
    side.acts.innerHTML = c.rows.filter((r) => r.id !== 'story').map((r) => `<span>${r.name} <b>${r.done}/${r.of}</b></span>`).join('');
  }

  return {
    // view: { player, police, search, blips, route, done, active, next, completion, posters }
    open(view) {
      g.drawImage(cityMap, 0, 0, SIZE, SIZE);
      g.textAlign = 'center';
      if (view.search) {
        const [sx, sz] = pos(view.search.x, view.search.z);
        g.fillStyle = 'rgba(255,40,60,0.25)';
        g.strokeStyle = 'rgba(255,60,80,0.9)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(sx, sz, view.search.r * scale, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      districts(view.posters);
      label('DITBURY BAY', ...pos(-240, 600), 'italic bold 18px "Trebuchet MS", sans-serif', '#e8fbff', 'rgba(0,0,0,0.6)', 4);
      drawGpsRoute(g, view.route, pos, 6);
      for (const b of view.blips) {
        if (b.kind === 'mission' || b.kind === 'poster') continue; // the jobs have their own markers
        const st = BLIP_STYLE[b.kind];
        dot(b.x, b.z, st.colour, st.label, st.r + 1);
      }
      jobMarkers(view);
      for (const c of view.police) dot(c.x, c.z, '#ff2a3a', '', 6);
      arrow(view.player);
      label('N', SIZE - 30, 40, '22px Impact, sans-serif', '#fff');
      sidePanel(view);
      el.classList.add('show');
    },
    close() { el.classList.remove('show'); },
    get visible() { return el.classList.contains('show'); },
  };
}

const pickXZ = (p) => ({ x: p.x, z: p.z });
