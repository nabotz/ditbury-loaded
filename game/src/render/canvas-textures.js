// Every texture in Ditbury is painted here on a canvas at load time: facades with lit and dark
// windows, road markings, crossings, paving, sand and the bay's ripples. No image files.
import * as THREE from 'three';
import { createRng } from '../core/seeded-rng.js';

export function canvasTexture(w, h, paint, { repeat = true, colour = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (colour) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function grit(ctx, w, h, rng, count, light, dark, size = 2) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rng.next() < 0.5 ? light : dark;
    ctx.fillRect(rng.next() * w, rng.next() * h, size, size);
  }
}

// One repeat of a facade: cols x rows windows. The wall is light so the building's own colour
// (a vertex colour) tints it; the emissive twin lights a random third of the windows at night.
export const FACADES = {
  lowrise: { cols: 4, rows: 4, cellW: 4, cellH: 3.2 },
  towers: { cols: 4, rows: 8, cellW: 3, cellH: 3.6 },
  industrial: { cols: 4, rows: 2, cellW: 4, cellH: 4 },
  neon: { cols: 4, rows: 4, cellW: 4, cellH: 3.2 },
  villas: { cols: 2, rows: 2, cellW: 5, cellH: 3.4 },
};

const CELL_PAINTERS = {
  lowrise(ctx, x, y, w, h, lit, rng) {
    ctx.fillStyle = '#f4efe7';
    ctx.fillRect(x, y, w, h);
    const wx = x + w * 0.3; const wy = y + h * 0.22; const ww = w * 0.4; const wh = h * 0.56;
    ctx.fillStyle = '#9a958c';
    ctx.fillRect(wx - w * 0.16, wy, w * 0.13, wh);
    ctx.fillRect(wx + ww + w * 0.03, wy, w * 0.13, wh);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    ctx.fillStyle = lit ? '#e8c890' : '#2d3b48';
    ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(wx, wy, ww * 0.45, wh);
    ctx.fillStyle = '#d9d2c6';
    ctx.fillRect(wx - 6, wy + wh + 4, ww + 12, 5);
    if (rng.next() < 0.3) { ctx.fillStyle = '#3b4a3e'; ctx.fillRect(wx - 4, wy + wh - 10, ww + 8, 10); }
  },
  towers(ctx, x, y, w, h, lit) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#c5d6e2');
    g.addColorStop(1, '#4a6175');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    if (lit) { ctx.fillStyle = 'rgba(255,250,230,0.25)'; ctx.fillRect(x, y, w, h); }
    ctx.fillStyle = '#e1e6ea';
    ctx.fillRect(x, y, 3, h);
    ctx.fillStyle = '#56636e';
    ctx.fillRect(x, y + h - 7, w, 7);
  },
  industrial(ctx, x, y, w, h, lit, rng, row) {
    for (let s = 0; s < w; s += 10) {
      ctx.fillStyle = (s / 10) % 2 ? '#d4d4d2' : '#f0f0ee';
      ctx.fillRect(x + s, y, 10, h);
    }
    ctx.fillStyle = '#8f9193';
    ctx.fillRect(x, y + h - 4, w, 4);
    if (row === 0) { ctx.fillStyle = lit ? '#e8d8a0' : '#3a4650'; ctx.fillRect(x + 8, y + h * 0.3, w - 16, h * 0.18); }
    if (row === 1 && rng.next() < 0.25) { ctx.fillStyle = '#6d6f72'; ctx.fillRect(x + w * 0.15, y + h * 0.15, w * 0.7, h * 0.85); }
  },
  neon(ctx, x, y, w, h, lit) {
    ctx.fillStyle = '#fbfaf7';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = lit ? '#f2d49a' : '#2f5f6c';
    ctx.fillRect(x + w * 0.08, y + h * 0.18, w * 0.84, h * 0.6);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + w * 0.08, y + h * 0.18, w * 0.3, h * 0.6);
    ctx.fillStyle = '#c9c4bc';
    ctx.fillRect(x, y + h * 0.8, w, h * 0.06);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y + h * 0.62, w, 4);
    for (let s = 6; s < w; s += 12) ctx.fillRect(x + s, y + h * 0.62, 2, h * 0.18);
  },
  villas(ctx, x, y, w, h, lit) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d8d4cc';
    ctx.fillRect(x + w * 0.12, y + h * 0.2, w * 0.76, h * 0.64);
    ctx.fillStyle = lit ? '#f5d79a' : '#304350';
    ctx.fillRect(x + w * 0.15, y + h * 0.23, w * 0.7, h * 0.58);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(x + w * 0.15, y + h * 0.23, w * 0.25, h * 0.58);
  },
};

// Where the glass is in one cell, as fractions of the cell: what lights up at night.
const GLASS = {
  lowrise: [0.3, 0.22, 0.4, 0.56],
  towers: [0.03, 0, 0.97, 0.9],
  industrial: [0.06, 0.3, 0.88, 0.18],
  neon: [0.08, 0.18, 0.84, 0.6],
  villas: [0.15, 0.23, 0.7, 0.58],
};

export function facadeTextures(style, seed = 1) {
  const f = FACADES[style];
  const lit = [];
  const rng = createRng(seed * 31 + style.length);
  for (let i = 0; i < f.cols * f.rows; i++) lit.push(rng.next() < (style === 'industrial' ? 0.15 : 0.38));
  const size = 512;
  const cw = size / f.cols;
  const ch = size / f.rows;
  const warm = style === 'towers' ? ['#dff0ff', '#fff6d8'] : ['#ffd27a', '#ffe6b0'];
  const paintCells = (ctx, glowOnly) => {
    const r = createRng(seed * 31 + style.length + 7);
    if (glowOnly) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size); }
    for (let row = 0; row < f.rows; row++) {
      for (let col = 0; col < f.cols; col++) {
        const x = col * cw;
        const y = row * ch;
        const fromBottom = f.rows - 1 - row;
        if (!glowOnly) { CELL_PAINTERS[style](ctx, x, y, cw, ch, false, r, fromBottom); continue; }
        if (!lit[row * f.cols + col] || (style === 'industrial' && fromBottom !== 0)) continue;
        const [gx, gy, gw, gh] = GLASS[style];
        ctx.fillStyle = warm[(row + col) % 2];
        ctx.fillRect(x + gx * cw, y + gy * ch, gw * cw, gh * ch);
      }
    }
    if (!glowOnly) grit(ctx, size, size, r, 1400, 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.07)');
  };
  return {
    map: canvasTexture(size, size, (ctx) => paintCells(ctx, false)),
    emissive: canvasTexture(size, size, (ctx) => paintCells(ctx, true)),
  };
}

export function roadTexture() {
  // 14 m across (u) by 12 m along (v): double yellow centre, dashed lane lines, solid edges
  return canvasTexture(256, 512, (ctx, w, h) => {
    const rng = createRng(5);
    ctx.fillStyle = '#3c3f43';
    ctx.fillRect(0, 0, w, h);
    grit(ctx, w, h, rng, 5000, 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.12)');
    const px = w / 14;
    ctx.fillStyle = '#e8b931';
    ctx.fillRect(w / 2 - 0.2 * px, 0, 0.12 * px, h);
    ctx.fillRect(w / 2 + 0.08 * px, 0, 0.12 * px, h);
    ctx.fillStyle = '#e9e9e2';
    for (const m of [3.5, 10.5]) ctx.fillRect(m * px - 1.5, 0, 3, h * 0.25);
    ctx.fillRect(0.35 * px, 0, 3, h);
    ctx.fillRect(w - 0.35 * px - 3, 0, 3, h);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (const m of [1.75, 5.25, 8.75, 12.25]) ctx.fillRect(m * px - 10, 0, 20, h);
  });
}

export function asphaltTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rng = createRng(9);
    ctx.fillStyle = '#3d4044';
    ctx.fillRect(0, 0, w, h);
    grit(ctx, w, h, rng, 4000, 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.12)');
  });
}

// A crossing arm: zebra stripes across the full road, then the stop line over the incoming half.
export function crosswalkTexture() {
  return canvasTexture(256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ecebe4';
    const px = w / 14;
    for (let s = 0.6; s < 13.6; s += 1.1) ctx.fillRect(s * px, 0, 0.55 * px, h * 0.72);
    ctx.fillRect(w / 2, h * 0.84, w / 2 - 0.4 * px, h * 0.1);
  }, { repeat: false });
}

export function pavementTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rng = createRng(13);
    ctx.fillStyle = '#c9c4ba';
    ctx.fillRect(0, 0, w, h);
    grit(ctx, w, h, rng, 2500, 'rgba(255,255,255,0.1)', 'rgba(0,0,0,0.08)');
    ctx.fillStyle = 'rgba(80,70,60,0.35)';
    for (let s = 0; s < w; s += 64) { ctx.fillRect(s, 0, 2, h); ctx.fillRect(0, s, w, 2); }
  });
}

export function groundNoiseTexture(seed = 3) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rng = createRng(seed);
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(0, 0, w, h);
    grit(ctx, w, h, rng, 6000, 'rgba(255,255,255,0.25)', 'rgba(0,0,0,0.1)', 3);
  });
}

export function sandTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rng = createRng(17);
    ctx.fillStyle = '#ead7a8';
    ctx.fillRect(0, 0, w, h);
    grit(ctx, w, h, rng, 7000, 'rgba(255,250,235,0.35)', 'rgba(150,120,70,0.18)', 2);
  });
}

export function planksTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const rng = createRng(21);
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = `hsl(28, ${30 + rng.next() * 15}%, ${42 + rng.next() * 10}%)`;
      ctx.fillRect(0, y, w, 15);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, y + 15, w, 1);
    }
    grit(ctx, w, h, rng, 1500, 'rgba(255,255,255,0.06)', 'rgba(0,0,0,0.1)');
  });
}

// Ripple normals for the bay: a few crossing sine swells, written as a tangent-space normal map.
export function waterNormalTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    const waves = [[3, 1, 0.9], [-2, 4, 0.6], [5, -3, 0.4], [1, 7, 0.25]];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let dx = 0;
        let dy = 0;
        for (const [kx, ky, a] of waves) {
          const ph = ((x * kx + y * ky) / w) * Math.PI * 2;
          dx += Math.cos(ph) * kx * a * 0.06;
          dy += Math.cos(ph) * ky * a * 0.06;
        }
        const len = Math.hypot(dx, dy, 1);
        const i = (y * w + x) * 4;
        img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
        img.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
        img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, { colour: false });
}
