// What cars leave behind: black skid marks laid by the rear tyres in every slide and handbrake
// turn (they fade over a minute), tyre smoke while they slide, a shower of sparks and a little
// dust at every crash, grey then black smoke from a bonnet that is losing the fight, flames when
// it is nearly gone, and an explosion (fireball, sparks, a column of black smoke that burns on for
// a while) when a car or Air One goes up. Only cars near the camera's subject make any of it.
import * as THREE from 'three';
import { createParticles, lookRandom } from './particles.js';
import { wheelPoints } from '../vehicles/tyres.js';

const SKIDS = 900;               // quads in the skid ring
const SKID_LIFE = 60;            // seconds before a mark has faded out
const SKID_WIDTH = 0.26;
const NEAR = 110;                // metres from Andrei within which cars make effects
const BURN_SECONDS = 24;         // how long a wreck keeps burning

const SKID_VERTEX = /* glsl */ `
  attribute float aBirth;
  uniform float uTime;
  uniform float uLife;
  varying float vAlpha;
  void main() {
    vAlpha = 0.62 * clamp(1.0 - (uTime - aBirth) / uLife, 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SKID_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  void main() {
    if (vAlpha <= 0.0) discard;
    gl_FragColor = vec4(0.035, 0.035, 0.04, vAlpha);
  }
`;

// A ring of dark quads on the road; the oldest is overwritten by the newest.
function createSkidMarks(scene) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(SKIDS * 6 * 3);
  const birth = new Float32Array(SKIDS * 6).fill(-1e6);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aBirth', new THREE.BufferAttribute(birth, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    vertexShader: SKID_VERTEX, fragmentShader: SKID_FRAGMENT,
    uniforms: { uTime: { value: 0 }, uLife: { value: SKID_LIFE } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    // over the road, the kerb, the lot ground and the zebras (see DEPTH_LADDER in streets-mesh.js)
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.name = 'skid-marks';
  mesh.renderOrder = 1;
  scene.add(mesh);
  let next = 0;
  let dirty = false;
  return {
    // one stretch of rubber from (ax, az) to (bx, bz) at ground height y
    lay(ax, az, bx, bz, y, time) {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.05 || len > 4) return;
      const sx = (-dz / len) * SKID_WIDTH * 0.5;
      const sz = (dx / len) * SKID_WIDTH * 0.5;
      const h = y + 0.02;
      const corners = [ax - sx, az - sz, ax + sx, az + sz, bx + sx, bz + sz, bx - sx, bz - sz];
      const order = [0, 2, 1, 0, 3, 2]; // two triangles facing up
      const base = next * 18;
      order.forEach((c, k) => {
        pos[base + k * 3] = corners[c * 2];
        pos[base + k * 3 + 1] = h;
        pos[base + k * 3 + 2] = corners[c * 2 + 1];
        birth[next * 6 + k] = time;
      });
      next = (next + 1) % SKIDS;
      dirty = true;
    },
    update(time) {
      material.uniforms.uTime.value = time;
      if (!dirty) return;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aBirth.needsUpdate = true;
      dirty = false;
    },
  };
}

export function createVehicleEffects(scene) {
  const smoke = createParticles(scene, { max: 1200, soft: 1.9, name: 'smoke' });
  const glow = createParticles(scene, { max: 600, additive: true, soft: 2.2, name: 'sparks-and-fire' });
  const skids = createSkidMarks(scene);
  const rand = lookRandom();
  const spread = (a) => (rand() * 2 - 1) * a;
  const tracks = new WeakMap();  // car -> last rear-wheel points while sliding
  const trails = new WeakMap();  // car -> rear-wheel points at the last smoke puff
  const burning = [];            // wrecks still on fire: { car, until }
  const blown = new WeakSet();   // cars that have already gone up
  let puffClock = 0;

  const sparks = (x, y, z, n, speed) => {
    for (let i = 0; i < n; i++) {
      glow.spawn(x, y, z, spread(speed), rand() * speed * 0.8 + 1, spread(speed), {
        life: 0.3 + rand() * 0.35, size: [0.16, 0.05], colour: [3.2, 2.1, 0.9], gravity: 14, drag: 1.5,
      });
    }
  };

  // the fireball is fewer, redder puffs than it looks like it needs: they add up, and too many
  // burn out to a white flash that reads as the sun, not as a car going up
  const explode = (x, y, z) => {
    for (let i = 0; i < 30; i++) {
      glow.spawn(x + spread(1.2), y + 0.8 + rand(), z + spread(1.2), spread(7), rand() * 7 + 1, spread(7), {
        life: 0.6 + rand() * 0.6, size: [2.6, 8 + rand() * 3], colour: [2.2, 0.55 + rand() * 0.35, 0.08], gravity: -1.5, drag: 2.5,
      });
    }
    for (let i = 0; i < 40; i++) {
      smoke.spawn(x + spread(1.5), y + 1.2, z + spread(1.5), spread(3.5), 2.5 + rand() * 3.5, spread(3.5), {
        life: 4 + rand() * 3, size: [3, 12 + rand() * 5], colour: [0.08, 0.075, 0.07], alpha: 0.9, gravity: -0.6, drag: 1.1,
      });
    }
    sparks(x, y + 1, z, 40, 11);
  };

  // where a car's nose is, for crash sparks and bonnet smoke
  const nose = (car, ahead) => {
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    return { x: car.x + fx * ahead, z: car.z + fz * ahead };
  };

  // a car that has just been wrecked, by bullets or by a crash, goes up once and burns on
  const wreck = (car) => {
    if (blown.has(car)) return;
    blown.add(car);
    explode(car.x, car.y, car.z);
    burning.push({ car, until: BURN_SECONDS });
  };

  return {
    // this step's events: crashes throw sparks, wrecks and Air One explode
    onEvents(events) {
      for (const e of events) {
        if (e.type === 'crash') for (const c of [e.car, e.other]) if (c && c.health <= 0 && !c.spec.boat) wreck(c);
        if (e.type === 'crash' && e.car && e.impact > 4) {
          const c = e.car;
          const p = e.other ? { x: (c.x + e.other.x) / 2, z: (c.z + e.other.z) / 2 } : nose(c, Math.sign(c.forward || 1) * c.spec.length * 0.5);
          sparks(p.x, c.y + 0.5, p.z, Math.min(26, Math.round(e.impact * 1.6)), 4 + e.impact * 0.3);
          for (let i = 0; i < 4; i++) {
            smoke.spawn(p.x + spread(0.6), c.y + 0.4, p.z + spread(0.6), spread(1.5), 0.8, spread(1.5), {
              life: 1.2, size: [0.6, 2.4], colour: [0.62, 0.58, 0.52], alpha: 0.35, gravity: -0.2, drag: 2,
            });
          }
        } else if (e.type === 'carWrecked' && e.car) {
          wreck(e.car);
        } else if (e.type === 'heliCrash') {
          explode(e.x, 0, e.z);
        }
      }
    },

    // every rendered frame: skids and tyre smoke from sliding cars, smoke and flames from damaged
    // ones, then move every particle. `scale` is the pixels per metre at 1 m from the camera.
    update(sim, dt, scale) {
      const { state, fleet } = sim;
      const p = state.player;
      const fx = p.mode === 'car' && p.car ? p.car : p;
      puffClock += dt;
      const puff = puffClock > 0.045;
      if (puff) puffClock = 0;
      for (const car of fleet.cars) {
        if (Math.abs(car.x - fx.x) > NEAR || Math.abs(car.z - fx.z) > NEAR || car.spec.boat) continue;
        const speed = Math.abs(car.forward);
        const sliding = car.health > 0
          && ((Math.abs(car.lateral) > 3.2 && speed + Math.abs(car.lateral) > 7) || (car.controls?.handbrake && speed > 6));
        const hx = Math.sin(car.heading);
        const hz = Math.cos(car.heading);
        const back = car.spec.wheelbase * 0.5;
        const half = car.spec.bike ? 0 : car.spec.width * 0.5 - 0.22;
        const wheels = car.spec.bike ? [[car.x - hx * back, car.z - hz * back]]
          : [-1, 1].map((s) => [car.x - hx * back + hz * half * s, car.z - hz * back - hx * half * s]);
        const last = tracks.get(car);
        if (sliding) {
          if (last) wheels.forEach(([x, z], i) => skids.lay(last[i][0], last[i][1], x, z, car.y, state.time));
          if (puff) {
            // a haze laid along each tyre's path since the last puff, so a fast slide leaves a
            // trail rather than a string of separate balls
            const prev = trails.get(car) ?? wheels;
            wheels.forEach(([x, z], i) => {
              const [px, pz] = prev[i] ?? [x, z];
              const n = Math.min(4, Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / 0.7)));
              for (let k = 0; k < n; k++) {
                const f = (k + rand()) / n;
                smoke.spawn(px + (x - px) * f + spread(0.2), car.y + 0.25, pz + (z - pz) * f + spread(0.2), spread(0.6) - car.vx * 0.08, 0.5, spread(0.6) - car.vz * 0.08, {
                  life: 1.4 + rand() * 0.7, size: [0.9, 3.8 + rand()], colour: [0.88, 0.88, 0.9], alpha: 0.2, gravity: -0.15, drag: 1.6,
                });
              }
            });
            trails.set(car, wheels);
          }
          tracks.set(car, wheels);
        } else if (last) { tracks.delete(car); trails.delete(car); }
        // burst tyres (a DPD spike strip): the bare rims grind sparks off the tarmac
        if (puff && car.burst && speed > 6) {
          wheelPoints(car).forEach(([x, z], i) => { if (car.burst[i] && rand() < 0.7) sparks(x, car.y + 0.12, z, 3, 2.5 + speed * 0.08); });
        }
        // damage: grey smoke from the bonnet below 40%, black below 20%, flames below 12%
        if (puff && car.health > 0 && car.health < 40) {
          const n = nose(car, car.spec.length * 0.32);
          const dark = car.health < 20 ? 0.1 : 0.42;
          smoke.spawn(n.x + spread(0.3), car.y + car.spec.height * 0.75, n.z + spread(0.3), spread(0.4) - car.vx * 0.3, 1.3, spread(0.4) - car.vz * 0.3, {
            life: 2.2 + rand(), size: [0.6, 3.4 + rand()], colour: [dark, dark, dark * 1.05], alpha: 0.62, gravity: -0.4, drag: 1.2,
          });
          if (car.health < 12) {
            for (let k = 0; k < 2; k++) {
              glow.spawn(n.x + spread(0.45), car.y + car.spec.height * 0.6, n.z + spread(0.45), spread(0.3), 1.8, spread(0.3), {
                life: 0.45 + rand() * 0.3, size: [1.3, 0.5], colour: [3.6, 1.5, 0.35], gravity: -2, drag: 1,
              });
            }
          }
        }
      }
      // wrecks burn on for a while: fire low down, black smoke climbing over the block
      for (let i = burning.length - 1; i >= 0; i--) {
        const b = burning[i];
        b.until -= dt;
        if (b.until <= 0 || !fleet.cars.includes(b.car)) { burning.splice(i, 1); continue; }
        if (!puff) continue;
        const c = b.car;
        for (let k = 0; k < 2; k++) {
          glow.spawn(c.x + spread(1.1), c.y + 0.7, c.z + spread(1.1), spread(0.4), 2, spread(0.4), {
            life: 0.5 + rand() * 0.35, size: [1.9, 0.6], colour: [3.8, 1.45, 0.35], gravity: -2.5, drag: 1,
          });
        }
        smoke.spawn(c.x + spread(0.8), c.y + 1.6, c.z + spread(0.8), spread(0.5), 2.4, spread(0.5), {
          life: 5 + rand() * 2, size: [1.6, 10], colour: [0.07, 0.07, 0.075], alpha: 0.72 * Math.min(1, b.until / 6), gravity: -0.3, drag: 0.8,
        });
      }
      skids.update(state.time);
      smoke.update(dt, scale);
      glow.update(dt, scale);
    },
  };
}
