// Pooled soft particles, drawn as one point cloud per pool: smoke, dust and tyre haze blend
// normally; sparks, flames and fireballs add light (their colours run past 1 so the bloom catches
// them). A particle has a position, a velocity, gravity, drag, a lifetime, and a size and an alpha
// it grows and fades through. Spawning overwrites the oldest slot, and the cloud is rewritten in
// place every frame, so nothing is allocated while the game runs.
import * as THREE from 'three';

const VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec4 aColour;
  uniform float uScale;
  varying vec4 vColour;
  void main() {
    vColour = aColour;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale / max(0.2, -mv.z);
  }
`;
const FRAGMENT = /* glsl */ `
  uniform float uSoft;
  varying vec4 vColour;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0 || vColour.a <= 0.0) discard;
    gl_FragColor = vec4(vColour.rgb, vColour.a * pow(1.0 - r, uSoft));
  }
`;

// A tiny xorshift for the look of things only (spark directions, puff sizes): the simulation's
// own random numbers are never touched by what the camera happens to see.
export function lookRandom(seed = 0x2545f491) {
  let x = seed;
  return () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

export function createParticles(scene, { max = 500, additive = false, soft = 1.5, name = 'particles' } = {}) {
  const geo = new THREE.BufferGeometry();
  const position = new Float32Array(max * 3);
  const colour = new Float32Array(max * 4);
  const size = new Float32Array(max);
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColour', new THREE.BufferAttribute(colour, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { uScale: { value: 600 }, uSoft: { value: soft } },
    transparent: true, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.name = name;
  points.renderOrder = additive ? 3 : 2;
  scene.add(points);

  // per particle: velocity, age and life, size from/to, alpha, gravity, drag, rgb
  const vel = new Float32Array(max * 3);
  const age = new Float32Array(max).fill(1);
  const life = new Float32Array(max).fill(1);
  const grow = new Float32Array(max * 2);
  const alpha = new Float32Array(max);
  const fall = new Float32Array(max * 2);
  const rgb = new Float32Array(max * 3);
  let next = 0;
  let alive = 0;

  return {
    // colour: [r, g, b] (past 1 for light); size: [from, to] in metres; gravity in m/s^2 (negative
    // for smoke that rises); drag per second.
    spawn(x, y, z, vx, vy, vz, { life: l = 1, size: [s0, s1] = [0.5, 1], colour: [r, g, b] = [1, 1, 1], alpha: a = 1, gravity = 0, drag = 0 } = {}) {
      const i = next;
      next = (next + 1) % max;
      position[i * 3] = x; position[i * 3 + 1] = y; position[i * 3 + 2] = z;
      vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      age[i] = 0; life[i] = l;
      grow[i * 2] = s0; grow[i * 2 + 1] = s1;
      alpha[i] = a;
      fall[i * 2] = gravity; fall[i * 2 + 1] = drag;
      rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b;
      alive = max;
    },
    // `scale` turns metres into pixels at 1 m: viewport height / (2 tan(fov / 2)).
    update(dt, scale) {
      material.uniforms.uScale.value = scale;
      if (!alive) return;
      let any = false;
      for (let i = 0; i < max; i++) {
        if (age[i] >= life[i]) { size[i] = 0; colour[i * 4 + 3] = 0; continue; }
        any = true;
        age[i] += dt;
        const k = Math.min(1, age[i] / life[i]);
        const d = Math.exp(-fall[i * 2 + 1] * dt);
        vel[i * 3] *= d; vel[i * 3 + 2] *= d;
        vel[i * 3 + 1] = vel[i * 3 + 1] * d - fall[i * 2] * dt;
        position[i * 3] += vel[i * 3] * dt;
        position[i * 3 + 1] += vel[i * 3 + 1] * dt;
        position[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] = grow[i * 2] + (grow[i * 2 + 1] - grow[i * 2]) * k;
        // a quick fade in, a long fade out
        const fade = Math.min(1, k * 8) * (1 - k) * (1 - k);
        colour[i * 4] = rgb[i * 3]; colour[i * 4 + 1] = rgb[i * 3 + 1]; colour[i * 4 + 2] = rgb[i * 3 + 2];
        colour[i * 4 + 3] = alpha[i] * fade;
      }
      if (!any) alive = 0;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aColour.needsUpdate = true;
      geo.attributes.aSize.needsUpdate = true;
    },
  };
}
