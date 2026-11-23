// Fake light for the night, cheap enough for every lamp in the city: soft pools of light on the
// ground, faint cones of lit haze under the lamp heads, and the fan a car's headlights throw on
// the road. All additive, all instanced or shared, and all fading into the fog with distance so
// far-off lamps do not shine through the haze. Strength follows the sky's night glow.
import * as THREE from 'three';

const GLOW_VERT = `varying vec2 vUv; varying vec3 vNormalView; varying vec3 vViewDir;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  vec4 local = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    local = instanceMatrix * local;
    n = mat3(instanceMatrix) * n;
  #endif
  vec4 mvPosition = modelViewMatrix * local;
  vNormalView = normalize(normalMatrix * n);
  vViewDir = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

// SHAPE picks the falloff. 0: a round pool, brightest in the middle. 1: a headlight fan, widening and fading ahead.
// 2: a cone of haze, brightest under the lamp and at the cone's middle, gone at its edges.
const GLOW_FRAG = `uniform vec3 uColour; uniform float uStrength;
varying vec2 vUv; varying vec3 vNormalView; varying vec3 vViewDir;
#include <fog_pars_fragment>
void main() {
  float a;
  #if SHAPE == 0
    float r = length(vUv - 0.5) * 2.0;
    a = pow(max(1.0 - r, 0.0), 1.7);
  #elif SHAPE == 1
    float ahead = vUv.y;
    float spread = abs(vUv.x - 0.5) * 2.0 / (0.35 + 0.65 * ahead);
    // (the base is clamped: interpolation can push the far edge just past 1, and pow of a
    // negative number is NaN, which the bloom would smear into a white line)
    a = (1.0 - smoothstep(0.55, 1.0, spread)) * smoothstep(0.0, 0.12, ahead) * pow(clamp(1.0 - ahead, 0.0, 1.0), 1.4);
  #else
    float facing = abs(dot(vNormalView, vViewDir));
    a = facing * facing * mix(0.25, 1.0, vUv.y);
  #endif
  #ifdef USE_FOG
    a *= 1.0 - smoothstep(fogNear * 0.6, fogFar * 0.85, vFogDepth);
  #endif
  vec3 c = vec3(1.0);
  #ifdef USE_INSTANCING_COLOR
    c = vInstanceColor;
  #endif
  gl_FragColor = vec4(uColour * c * a * uStrength, 1.0);
}`;

const SHAPES = { pool: 0, beam: 1, cone: 2 };

// One additive glow material: `shape` is pool, beam or cone.
export function glowMaterial(shape, colour) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColour: { value: new THREE.Color(colour) }, uStrength: { value: 0 } }]),
    vertexShader: GLOW_VERT.replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\n#ifdef USE_INSTANCING_COLOR\nvarying vec3 vInstanceColor;\n#endif')
      .replace('vUv = uv;', 'vUv = uv;\n  #ifdef USE_INSTANCING_COLOR\n  vInstanceColor = instanceColor;\n  #endif'),
    fragmentShader: GLOW_FRAG.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\n#ifdef USE_INSTANCING_COLOR\nvarying vec3 vInstanceColor;\n#endif'),
    defines: { SHAPE: SHAPES[shape] },
    fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: shape === 'cone' ? THREE.DoubleSide : THREE.FrontSide,
  });
}

const flatQuad = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// Pools of light on the ground under `spots` ([{ x, y, z, colour? }]), `radius` metres across.
export function createLightPools(spots, { radius, colour, lift = 0.21 }) {
  const material = glowMaterial('pool', colour);
  const mesh = new THREE.InstancedMesh(flatQuad(), material, spots.length);
  const m = new THREE.Matrix4();
  const tint = new THREE.Color();
  spots.forEach((s, i) => {
    m.makeScale(radius * 2, 1, radius * 2).setPosition(s.x, lift, s.z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, tint.set(s.colour ?? '#ffffff'));
  });
  mesh.renderOrder = 2;
  mesh.name = 'light-pools';
  return { mesh, setStrength(s) { material.uniforms.uStrength.value = s; mesh.visible = s > 0.01; } };
}

// Cones of lit haze hanging from lamp heads at `spots` down to the ground.
export function createLightCones(spots, { height, radius, colour }) {
  const material = glowMaterial('cone', colour);
  // an open cone: narrow at the lamp (top, v = 1), wide on the ground (v = 0)
  const geo = new THREE.CylinderGeometry(0.25, radius, height, 14, 1, true);
  geo.translate(0, -height / 2, 0);
  const mesh = new THREE.InstancedMesh(geo, material, spots.length);
  const m = new THREE.Matrix4();
  const tint = new THREE.Color();
  spots.forEach((s, i) => {
    m.makeTranslation(s.x, s.y, s.z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, tint.set(s.colour ?? '#ffffff'));
  });
  mesh.renderOrder = 3;
  mesh.name = 'light-cones';
  return { mesh, setStrength(s) { material.uniforms.uStrength.value = s; mesh.visible = s > 0.01; } };
}

// The road ahead of a car lit by its headlights: one shared material, one quad per car.
export function headlightBeamMaterial() {
  return glowMaterial('beam', '#fff1d0');
}

export function headlightBeamGeometry(width, length) {
  const geo = flatQuad();
  geo.scale(width, 1, length);
  geo.translate(0, 0, length / 2);
  // uv.y runs from the bumper (0) to the far end (1)
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  return geo;
}
