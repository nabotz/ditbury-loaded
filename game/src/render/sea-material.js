// The bay's water, as a shader of its own rather than a lit plastic sheet. Four travelling swells
// and a finer chop make the surface normal; a Fresnel term mirrors the sky's own colours for the
// hour; the sun (or the moon) lays a glittering road across the bay at golden hour; the water
// turns turquoise and clear over Sunpier's sand, and surf foam washes up the beach and slaps the
// Harborside quay. City lights at night leave warm, wobbling streaks near the shore.
import * as THREE from 'three';
import { SEA_LEVEL, BEACH, DOCK, EAST_SHORE } from '../world/ground.js';

// the z where the beach slope dips under sea level: the waterline the surf foam runs along
export const WATERLINE_Z = BEACH.z0 + (BEACH.z1 - BEACH.z0) * ((BEACH.y0 - SEA_LEVEL) / (BEACH.y0 - BEACH.y1));

const SEA_VERT = `varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const SEA_FRAG = `uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunPower;
uniform vec3 uSkyTop; uniform vec3 uSkyHorizon; uniform vec3 uDeep; uniform vec3 uShallow; uniform float uLight;
uniform float uGlow; uniform float uWaterline; uniform float uQuay; uniform float uEastShore;
varying vec3 vWorld;
#include <fog_pars_fragment>

// slope of one travelling sine swell: direction, wavenumber, speed, height
vec2 swell(vec2 p, vec2 dir, float k, float speed, float amp) {
  return dir * cos(dot(p, dir) * k + uTime * speed) * k * amp;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 p = vWorld.xz;
  vec3 toEye = cameraPosition - vWorld;
  float dist = length(toEye);
  vec3 V = toEye / dist;

  // the surface: long swells everywhere, a finer chop up close that fades before it can shimmer
  vec2 slope = swell(p, vec2(0.287, 0.958), 0.19, 1.05, 0.42)
    + swell(p, vec2(-0.8, 0.6), 0.33, 1.6, 0.2)
    + swell(p, vec2(0.97, 0.24), 0.71, 2.4, 0.07)
    + swell(p, vec2(-0.196, -0.98), 1.27, 3.2, 0.035);
  float near = clamp(1.0 - dist / 220.0, 0.0, 1.0);
  vec2 q = p * 0.9 + vec2(uTime * 0.6, uTime * 0.35);
  float n0 = noise(q);
  slope += (vec2(noise(q + vec2(0.35, 0.0)), noise(q + vec2(0.0, 0.35))) - n0) * 0.9 * near;
  slope *= mix(0.45, 1.0, near);
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

  // how far out from Sunpier's waterline, and from the quay at the docks
  float onBeach = step(0.0, p.x) * step(p.x, uEastShore);
  float offshore = p.y - uWaterline;
  float shallow = onBeach * (1.0 - smoothstep(0.0, 46.0, offshore));

  // body colour, then the sky mirrored in it
  vec3 body = mix(uDeep, uShallow, shallow) * uLight;
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);
  // a stylised bay: it never turns fully into a mirror, so the water keeps its tropical colour
  vec3 sky = mix(uSkyHorizon, uSkyTop, pow(R.y, 0.3));
  float fresnel = 0.04 + 0.6 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 col = mix(body, sky, fresnel);

  // the sun's (or moon's) road: a hot core of glints and a broad sheen around it
  float s = max(dot(R, uSunDir), 0.0);
  col += uSunColor * (pow(s, 1200.0) * 60.0 + pow(s, 140.0) * 1.6 + pow(s, 12.0) * 0.12) * uSunPower;

  // night: neon and street lamps along the boulevard streak the water near the shore
  float streak = (0.5 + 0.5 * sin(p.x * 0.31 + slope.x * 6.0)) * (0.5 + 0.5 * sin(p.x * 0.073 + 1.7));
  float shoreLights = onBeach * exp(-max(offshore, 0.0) / 60.0) * smoothstep(0.0, 4.0, offshore);
  col += mix(vec3(1.0, 0.45, 0.75), vec3(1.0, 0.75, 0.4), step(0.5, fract(p.x * 0.011))) * streak * shoreLights * uGlow * 0.9;

  // surf: a foam line that runs up the sand and back, broken up by the chop; the quay's slap
  float surge = 2.2 + sin(uTime * 0.7 + p.x * 0.045) * 1.6 + sin(uTime * 1.3 + p.x * 0.11) * 0.6;
  float foam = onBeach * (1.0 - smoothstep(surge - 1.2, surge + 1.4, offshore)) * smoothstep(-0.5, 0.6, offshore);
  foam += onBeach * smoothstep(0.62, 0.95, n0) * (1.0 - smoothstep(4.0, 14.0, offshore)) * 0.6;
  float quay = step(p.x, 0.0) * (1.0 - smoothstep(0.0, 1.6 + n0, p.y - uQuay));
  foam = clamp(max(foam, quay * 0.8), 0.0, 1.0);
  col = mix(col, vec3(0.92, 0.95, 0.97) * (uLight * 0.9 + 0.08), foam * 0.85);

  // clear over the sand, deep and opaque further out
  float alpha = mix(0.95, 0.55, shallow * (1.0 - foam));
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export function createSeaMaterial() {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() }, uSunPower: { value: 1 },
    uSkyTop: { value: new THREE.Color() }, uSkyHorizon: { value: new THREE.Color() },
    uDeep: { value: new THREE.Color('#0a5a86') }, uShallow: { value: new THREE.Color('#22d6c8') }, uLight: { value: 1 },
    uGlow: { value: 0 }, uWaterline: { value: WATERLINE_Z }, uQuay: { value: DOCK.z1 }, uEastShore: { value: EAST_SHORE },
  }]);
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, fog: true, transparent: true, depthWrite: false,
  });
  return {
    material,
    // Per frame: the clock for the waves, and the sky's light for the hour.
    update(time, sky) {
      const u = material.uniforms;
      u.uTime.value = time;
      u.uSunDir.value.copy(sky.sunDir);
      u.uSunColor.value.copy(sky.uniforms.uSun.value);
      u.uSunPower.value = Math.min(1.2, sky.sun.intensity / 2.4);
      u.uSkyTop.value.copy(sky.uniforms.uTop.value);
      u.uSkyHorizon.value.copy(sky.uniforms.uHorizon.value);
      u.uLight.value = Math.min(1.1, 0.12 + sky.hemi.intensity * 0.45 + sky.sun.intensity * 0.22);
      u.uGlow.value = sky.glow;
    },
  };
}
