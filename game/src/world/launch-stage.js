// The DitburyOS launch stage on Sunpier Beach (plan in launch-plan.js): a black deck with steps at
// the back, a truss frame hung with coloured spots, speaker stacks, an LED wall with Preston
// Maddox's face and the launch slogan, HYPERFLOP flags, a podium, crowd barriers and a carpet up
// the aisle. After LIVE FIRE the wall shows a frozen error screen for the rest of the game.
import * as THREE from 'three';
import { GeometryBuilder } from '../render/geometry-builder.js';
import { canvasTexture } from '../render/canvas-textures.js';
import { createLightPools } from '../render/light-pools.js';
import { drawMaddox } from './billboards.js';
import { groundHeight } from './ground.js';
import { LAUNCH } from './launch-plan.js';

// The LED wall before anything goes wrong: Preston's face on the right, name and slogan on the left.
function launchWall() {
  return canvasTexture(1024, 440, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#12062e');
    g.addColorStop(0.6, '#2b1aa8');
    g.addColorStop(1, '#ff3fa4');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    drawMaddox(ctx, 830, 230, 1.25);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 128px Impact, "Arial Black", sans-serif';
    ctx.fillText('DitburyOS', 46, 150);
    ctx.font = 'bold 46px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#9fe7ff';
    ctx.fillText('LAUNCH NIGHT · SUNPIER BEACH', 50, 222, 620);
    ctx.font = 'italic 40px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('The first AI-run city.', 50, 300, 620);
    ctx.fillText('Humans optional.', 50, 350, 620);
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('POWERED BY HYPERFLOP · PAID IN $DITCOIN', 50, 408, 620);
  }, { repeat: false });
}

function crashedWall() {
  return canvasTexture(1024, 440, (ctx, w, h) => {
    ctx.fillStyle = '#0b2a8f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 120px "Trebuchet MS", sans-serif';
    ctx.fillText(':(', 60, 150);
    ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
    ctx.fillText('DitburyOS ran into a human and needs to restart.', 60, 240, w - 120);
    ctx.font = '34px "Trebuchet MS", sans-serif';
    ctx.fillText('Stop code: SEVERANCE_PACKAGE_NOT_FOUND', 60, 310, w - 120);
    ctx.fillText('Your city is 0% optimised.', 60, 362, w - 120);
  }, { repeat: false });
}

const SPOT_COLOURS = ['#ff3fa4', '#22e3ff', '#b45cff', '#ffcc33', '#22e3ff', '#ff3fa4'];

export function buildLaunchStage() {
  const { x, z, deck, screen, podium, barrierZ, barrierTop } = LAUNCH;
  const group = new THREE.Group();
  const g = new GeometryBuilder();
  const sand = groundHeight(x, z);
  const base = sand - 0.6;
  // deck, its skirt and the steps down the back
  g.box(x, (base + deck.top) / 2, z, deck.w, deck.top - base, deck.d, '#1b1d24', { topColour: '#24262e' });
  g.box(x, deck.top + 0.01, z - deck.d / 2 + 0.3, deck.w, 0.04, 0.6, '#ff3fa4');
  for (let s = 0; s < 4; s++) g.box(x + 8, deck.top - 0.3 - s * 0.33, z + deck.d / 2 + 0.5 + s * 0.6, 3, 0.33, 0.6, '#2a2d36');
  // truss: four towers and a beam across the front and back
  for (const dx of [-deck.w / 2, deck.w / 2]) {
    for (const dz of [-deck.d / 2, deck.d / 2]) g.box(x + dx, deck.top + 5.5, z + dz, 0.5, 11, 0.5, '#9aa3ad');
    g.box(x + dx, deck.top + 11, z, 0.5, 0.5, deck.d, '#9aa3ad');
  }
  for (const dz of [-deck.d / 2, deck.d / 2]) g.box(x, deck.top + 11, z + dz, deck.w, 0.5, 0.5, '#9aa3ad');
  // speaker stacks beside the deck, LED frame, podium with a HYPERFLOP purple face
  for (const dx of [-deck.w / 2 - 2, deck.w / 2 + 2]) {
    for (let k = 0; k < 3; k++) g.box(x + dx, sand + 0.8 + k * 1.6, z - 2, 1.8, 1.5, 1.4, '#0e0f13');
  }
  g.box(x, deck.top + screen.h / 2 + 0.4, screen.z + 0.25, screen.w + 0.8, screen.h + 0.8, 0.4, '#0e0f13');
  g.box(podium.x, deck.top + 0.55, podium.z, 1.1, 1.1, 0.7, '#9b2cff');
  // crowd barriers (a gap for the aisle) and a red carpet up to it
  for (const [x0, x1] of [[x - 14, x - 2], [x + 2, x + 14]]) {
    for (let bx = x0; bx < x1 - 0.1; bx += 2) {
      g.box(bx + 1, groundHeight(bx + 1, barrierZ) + barrierTop - 0.06, barrierZ, 1.9, 0.12, 0.1, '#d7dde6');
      g.box(bx + 1, groundHeight(bx + 1, barrierZ) + barrierTop / 2, barrierZ, 1.9, barrierTop - 0.12, 0.04, '#aab3bd');
      g.box(bx + 0.1, groundHeight(bx, barrierZ) + barrierTop / 2, barrierZ, 0.08, barrierTop, 0.5, '#d7dde6');
    }
  }
  for (let cz = 498; cz < barrierZ; cz += 2) g.box(x, groundHeight(x, cz) + 0.02, cz + 1, 3, 0.04, 2.05, '#c0182f');
  // flags on poles at the boulevard end of the aisle
  for (const dx of [-6, 6]) {
    g.box(x + dx, 3.2, 499, 0.12, 6.4, 0.12, '#d7dde6');
    g.box(x + dx + 0.75 * Math.sign(dx), 5.4, 499, 1.4, 2, 0.05, dx < 0 ? '#9b2cff' : '#22e3ff');
  }
  const mesh = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 }));
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);

  const walls = { live: launchWall(), crashed: crashedWall() };
  const wallMat = new THREE.MeshBasicMaterial({ map: walls.live, toneMapped: false });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(screen.w, screen.h), wallMat);
  wall.position.set(x, deck.top + screen.h / 2 + 0.4, screen.z);
  wall.rotation.y = Math.PI; // faces the crowd and the boulevard
  group.add(wall);
  // the spots on the front beam, and the pools they throw on the deck and the front rows
  const spotMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const spots = new GeometryBuilder();
  const pools = [];
  SPOT_COLOURS.forEach((c, i) => {
    const sx = x - deck.w / 2 + 2 + i * ((deck.w - 4) / 5);
    spots.box(sx, deck.top + 10.5, z - deck.d / 2, 0.6, 0.6, 0.6, c);
    pools.push({ x: sx, z: z - 1 - (i % 2) * 6, colour: c });
  });
  group.add(new THREE.Mesh(spots.build(), spotMat));
  const glow = createLightPools(pools, { radius: 4.5, colour: '#ffffff', lift: deck.top + 0.03 });
  group.add(glow.mesh);
  let crashed = false;
  return {
    group,
    setNightGlow(level) {
      spotMat.color.setScalar(0.8 + level * 2);
      glow.setStrength(0.25 + level * 0.9);
    },
    // after LIVE FIRE the wall stays on its error screen
    setCrashed(on) {
      if (on === crashed) return;
      crashed = on;
      wallMat.map = on ? walls.crashed : walls.live;
      wallMat.needsUpdate = true;
    },
  };
}
