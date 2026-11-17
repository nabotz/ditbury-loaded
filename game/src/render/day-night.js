// Sky, sun, ambient light and fog from the clock: a gradient sky dome with a sun disc, keyed
// palettes for dawn, noon, golden hour, sunset and night, and a reflection map rebuilt from the
// sky as the hours turn so glass towers and the bay mirror the right colours.
import * as THREE from 'three';

// Palettes by hour; the clock blends between neighbours.
export const SKY_KEYS = [
  { h: 0, top: '#0a1230', horizon: '#1e2a4c', sun: '#8aa2ff', sunI: 0.35, sky: '#4a5f9a', ground: '#1b1f2a', hemiI: 0.45, fog: '#1a2240', near: 60, far: 760, exposure: 0.95, glow: 1 },
  { h: 5, top: '#0d1636', horizon: '#2a3155', sun: '#8aa2ff', sunI: 0.35, sky: '#4a5f9a', ground: '#1b1f2a', hemiI: 0.45, fog: '#232a48', near: 60, far: 760, exposure: 0.95, glow: 1 },
  { h: 6.3, top: '#5878b2', horizon: '#f5a57c', sun: '#ffb07a', sunI: 1.3, sky: '#9fb7e0', ground: '#6d5a4a', hemiI: 0.65, fog: '#e5b59a', near: 90, far: 820, exposure: 1.0, glow: 0.5 },
  { h: 8.5, top: '#4b92df', horizon: '#c4e2f5', sun: '#fff0d8', sunI: 2.7, sky: '#cfe7ff', ground: '#8a7a60', hemiI: 0.9, fog: '#c6e0f0', near: 140, far: 1000, exposure: 1.0, glow: 0 },
  { h: 13, top: '#2c84e6', horizon: '#c2e4f8', sun: '#ffffff', sunI: 3.1, sky: '#d6ecff', ground: '#8f8068', hemiI: 0.95, fog: '#c9e5f5', near: 150, far: 1050, exposure: 1.0, glow: 0 },
  { h: 16.3, top: '#3a84d6', horizon: '#f0d4ac', sun: '#ffe2b0', sunI: 2.9, sky: '#d8e6f5', ground: '#93785a', hemiI: 0.85, fog: '#ead5b8', near: 130, far: 980, exposure: 1.0, glow: 0 },
  { h: 17.6, top: '#4a7ec6', horizon: '#ffb26a', sun: '#ffac5c', sunI: 3.0, sky: '#f2cda6', ground: '#7a5a40', hemiI: 0.8, fog: '#f0b88c', near: 110, far: 900, exposure: 1.05, glow: 0.1 },
  { h: 18.6, top: '#3a4f8f', horizon: '#ff7d55', sun: '#ff7840', sunI: 1.6, sky: '#c98aa0', ground: '#4a3a40', hemiI: 0.6, fog: '#c47c70', near: 90, far: 850, exposure: 1.0, glow: 0.65 },
  { h: 19.7, top: '#18214d', horizon: '#5d4377', sun: '#9a86ff', sunI: 0.45, sky: '#6464a0', ground: '#2a2430', hemiI: 0.45, fog: '#352c55', near: 70, far: 780, exposure: 0.95, glow: 1 },
  { h: 24, top: '#0a1230', horizon: '#1e2a4c', sun: '#8aa2ff', sunI: 0.35, sky: '#4a5f9a', ground: '#1b1f2a', hemiI: 0.45, fog: '#1a2240', near: 60, far: 760, exposure: 0.95, glow: 1 },
];

const SKY_VERT = `varying vec3 vDir;
void main() { vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;
const SKY_FRAG = `uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; uniform float uSunVis; uniform float uStars;
varying vec3 vDir;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.5));
  col = mix(col, uHorizon * 0.85, clamp(-h * 6.0, 0.0, 1.0));
  float s = max(dot(d, uSunDir), 0.0);
  col += uSun * (pow(s, 1400.0) * 14.0 + pow(s, 60.0) * 0.5 + pow(s, 6.0) * 0.18) * uSunVis;
  vec3 cell = floor(d * 380.0);
  float star = step(0.9965, hash(cell)) * uStars * clamp(h * 4.0, 0.0, 1.0);
  col += vec3(star);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const lerpKey = (hour) => {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < SKY_KEYS.length - 2 && SKY_KEYS[i + 1].h <= h) i++;
  const a = SKY_KEYS[i];
  const b = SKY_KEYS[i + 1];
  const t = (h - a.h) / (b.h - a.h);
  return { a, b, t };
};

export function createDayNight(scene, renderer) {
  const uniforms = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSun: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunVis: { value: 1 }, uStars: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.scale.setScalar(3000);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  const hemi = new THREE.HemisphereLight('#ffffff', '#444444', 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 700;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  scene.fog = new THREE.Fog('#ffffff', 100, 1000);
  scene.environmentIntensity = 0.5;

  // reflections: a small scene holding only the sky, baked into a PMREM cube when the light changes
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(sky.geometry, sky.material);
  envSky.scale.setScalar(100);
  envScene.add(envSky);
  let envTarget = null;
  let envHour = -99;

  const ca = new THREE.Color();
  const cb = new THREE.Color();
  const mix = (target, ka, kb, t) => target.copy(ca.set(ka)).lerp(cb.set(kb), t);

  const state = {
    sky, sun, hemi, glow: 0, sunDir: new THREE.Vector3(),
    fogScale: 1, // the title fly-over sees the whole city, so it thins the haze
    // Sets every light for the hour (0-24), centring the sun's shadow box on `focus`.
    update(hour, focus) {
      const { a, b, t } = lerpKey(hour);
      mix(uniforms.uTop.value, a.top, b.top, t);
      mix(uniforms.uHorizon.value, a.horizon, b.horizon, t);
      mix(uniforms.uSun.value, a.sun, b.sun, t);
      mix(sun.color, a.sun, b.sun, t);
      mix(hemi.color, a.sky, b.sky, t);
      mix(hemi.groundColor, a.ground, b.ground, t);
      mix(scene.fog.color, a.fog, b.fog, t);
      sun.intensity = a.sunI + (b.sunI - a.sunI) * t;
      hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * t;
      scene.fog.near = (a.near + (b.near - a.near) * t) * state.fogScale;
      scene.fog.far = (a.far + (b.far - a.far) * t) * state.fogScale;
      renderer.toneMappingExposure = a.exposure + (b.exposure - a.exposure) * t;
      state.glow = a.glow + (b.glow - a.glow) * t;
      uniforms.uStars.value = state.glow;
      // the sun rises over the eastern hills and sets into the bay's western haze
      const h = ((hour % 24) + 24) % 24;
      const day = h >= 6 && h <= 18.9;
      const ang = ((h - 6) / 12.6) * Math.PI;
      const dir = day ? state.sunDir.set(Math.cos(ang), Math.max(0.04, Math.sin(ang)) * 0.9, 0.38)
        : state.sunDir.set(-Math.cos(ang), 0.55, -0.3);
      dir.normalize();
      uniforms.uSunDir.value.copy(dir);
      uniforms.uSunVis.value = day ? 1 : 0.15;
      const fx = focus ? focus.x : 0;
      const fz = focus ? focus.z : 0;
      sun.target.position.set(fx, 0, fz);
      sun.position.set(fx + dir.x * 320, dir.y * 320, fz + dir.z * 320);
      sky.position.set(fx, 0, fz);
      if (Math.abs(h - envHour) > 0.2 || !envTarget) {
        envHour = h;
        if (envTarget) envTarget.dispose();
        envTarget = pmrem.fromScene(envScene, 0, 1, 1000);
        scene.environment = envTarget.texture;
      }
    },
  };
  return state;
}
