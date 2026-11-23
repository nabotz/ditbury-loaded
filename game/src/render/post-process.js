// Ditbury's camera film. The scene renders into a linear HDR buffer; its brightest light (the
// sun on chrome, neon tubes, street lamps, lit windows, police bars) bleeds out through a bloom
// built from a chain of ever smaller copies; one last pass adds the glow back, grades the frame
// for the hour (warm golden hour, cool blue night, a touch more colour), tone-maps it and darkens
// the corners. The grade itself comes from the sky's palette for the hour (render/day-night.js).
import * as THREE from 'three';

const BLOOM_LEVELS = 6;

const FULLSCREEN_VERT = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// The bright pass: keeps only light above the threshold, eased in over a soft knee so the edge of
// the cut does not band.
const BRIGHT_PASS_FRAG = `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThreshold; uniform float uKnee;
varying vec2 vUv;
vec3 bright(vec2 uv) {
  vec3 c = max(texture2D(tSrc, uv).rgb, vec3(0.0)); // max() also drops a stray NaN on most GPUs
  float peak = max(c.r, max(c.g, c.b));
  float soft = clamp(peak - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  return min(c * max(soft, peak - uThreshold) / max(peak, 1e-4), vec3(24.0));
}
void main() {
  // four taps: this pass also halves the resolution, and a lone hot pixel must not flicker
  vec3 c = bright(vUv + vec2(-0.5, -0.5) * uTexel) + bright(vUv + vec2(0.5, -0.5) * uTexel)
    + bright(vUv + vec2(-0.5, 0.5) * uTexel) + bright(vUv + vec2(0.5, 0.5) * uTexel);
  gl_FragColor = vec4(c * 0.25, 1.0);
}`;

// Halves the image: the centre and four diagonal neighbours, each a bilinear 2x2 average.
const DOWNSAMPLE_FRAG = `uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += texture2D(tSrc, vUv + vec2(-1.0, -1.0) * uTexel).rgb;
  c += texture2D(tSrc, vUv + vec2(1.0, -1.0) * uTexel).rgb;
  c += texture2D(tSrc, vUv + vec2(-1.0, 1.0) * uTexel).rgb;
  c += texture2D(tSrc, vUv + vec2(1.0, 1.0) * uTexel).rgb;
  gl_FragColor = vec4(c * 0.125, 1.0);
}`;

// Doubles the smaller level back up with a tent filter and lays it over this level's own copy.
const UPSAMPLE_FRAG = `uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uTexel; uniform float uSpread;
varying vec2 vUv;
void main() {
  vec2 t = uTexel * uSpread;
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += (texture2D(tSrc, vUv + vec2(t.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(t.x, 0.0)).rgb
    + texture2D(tSrc, vUv + vec2(0.0, t.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  c += texture2D(tSrc, vUv + t).rgb + texture2D(tSrc, vUv - t).rgb
    + texture2D(tSrc, vUv + vec2(t.x, -t.y)).rgb + texture2D(tSrc, vUv + vec2(-t.x, t.y)).rgb;
  gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c / 16.0, 1.0);
}`;

// Glow back in, the hour's grade, tone mapping to the screen, then contrast and the vignette.
const COMPOSITE_FRAG = `uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uBloom;
uniform vec3 uTint; uniform float uSaturation; uniform float uContrast; uniform float uVignette;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uBloom;
  c *= uTint;
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(luma), c, uSaturation), 0.0);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = clamp((gl_FragColor.rgb - 0.5) * uContrast + 0.5, 0.0, 1.0);
  vec2 d = vUv - 0.5;
  gl_FragColor.rgb *= 1.0 - uVignette * smoothstep(0.12, 0.62, dot(d, d) * 2.0);
}`;

const hdrTarget = (w, h, samples = 0) => new THREE.WebGLRenderTarget(w, h, {
  type: THREE.HalfFloatType, samples, depthBuffer: samples > 0,
  minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
});

const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
  vertexShader: FULLSCREEN_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false,
});

// Wraps the renderer: call render(scene, camera) in place of renderer.render, and setSize on
// resize. `grade` is the sky's live grade for the hour: { bloom, threshold, tint, saturation }.
export function createPostProcess(renderer, grade) {
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  const sceneTarget = hdrTarget(size.x, size.y, 4);
  const down = [];
  const up = [];
  for (let i = 0; i < BLOOM_LEVELS; i++) { down.push(hdrTarget(1, 1)); up.push(hdrTarget(1, 1)); }

  const bright = pass(BRIGHT_PASS_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1 }, uKnee: { value: 0.5 } });
  const downsample = pass(DOWNSAMPLE_FRAG, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const upsample = pass(UPSAMPLE_FRAG, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uSpread: { value: 1 } });
  const composite = pass(COMPOSITE_FRAG, {
    tScene: { value: sceneTarget.texture }, tBloom: { value: up[0].texture }, uBloom: { value: 0.5 },
    uTint: { value: new THREE.Color(1, 1, 1) }, uSaturation: { value: 1.1 }, uContrast: { value: 1.05 }, uVignette: { value: 0.24 },
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function draw(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCamera);
  }

  function setSize() {
    renderer.getDrawingBufferSize(size);
    sceneTarget.setSize(size.x, size.y);
    let w = size.x;
    let h = size.y;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
      down[i].setSize(w, h);
      up[i].setSize(w, h);
    }
  }
  setSize();

  return {
    enabled: true,
    setSize,
    render(scene, camera) {
      if (!this.enabled) {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }
      renderer.setRenderTarget(sceneTarget);
      renderer.render(scene, camera);
      // bright light only, at half size, then down the chain
      bright.uniforms.tSrc.value = sceneTarget.texture;
      bright.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      bright.uniforms.uThreshold.value = grade.threshold;
      bright.uniforms.uKnee.value = grade.threshold * 0.5;
      draw(bright, down[0]);
      for (let i = 1; i < BLOOM_LEVELS; i++) {
        downsample.uniforms.tSrc.value = down[i - 1].texture;
        downsample.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height);
        draw(downsample, down[i]);
      }
      // back up: each level gathers every smaller one, so the glow has a core and a wide halo
      for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
        const small = i === BLOOM_LEVELS - 2 ? down[i + 1] : up[i + 1];
        upsample.uniforms.tSrc.value = small.texture;
        upsample.uniforms.tBase.value = down[i].texture;
        upsample.uniforms.uTexel.value.set(1 / small.width, 1 / small.height);
        draw(upsample, up[i]);
      }
      composite.uniforms.uBloom.value = grade.bloom / BLOOM_LEVELS;
      composite.uniforms.uTint.value.copy(grade.tint);
      composite.uniforms.uSaturation.value = grade.saturation;
      draw(composite, null);
    },
  };
}
