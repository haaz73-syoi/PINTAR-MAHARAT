import * as THREE from 'three'

/*
 * Living water, made in the shader: waves that cross and break up each other's rhythm, a current
 * that carries them along the channels, rings spreading from the spout, the sky on the surface at a
 * low angle and the bed showing through from above. One material serves the well, the basin, the
 * channels, the horses' trough and the jar in the traveller's hand.
 *
 * Each vertex says how its water behaves in `flow`: metres a second along x and z, then how restless
 * it is (0 still … 1 stirred), then how deep it looks (0 the bed shows … 1 dark; below 0 the water is
 * carried about, so its waves belong to the vessel and not to the ground it passes over).
 */
export const waterTime = { value: 0 }
/** Where the spout falls into the basin (world x, z). */
export const spoutAt = { value: new THREE.Vector2(1e6, 1e6) }
/**
 * A river or a canal, seen from afar: long waves go on where the ripples are too fine to see, and the
 * water gives back the sky it lies under, the horizon at a low angle and the height above it closer by.
 */
export const openWater = { on: { value: 0 }, horizon: { value: new THREE.Color() }, high: { value: new THREE.Color() } }

const WAVES = /* glsl */ `
uniform float uTime;
uniform vec2 uSpout;
varying vec2 vWater;
varying vec4 vFlow;
varying vec3 vUp;
// Height and slope of the surface (metres) at p.
vec3 waves(vec2 p, float rough) {
  vec2 q = p + 0.09 * sin(p.yx * 5.3 + vec2(uTime * 1.1, -uTime * 0.9));
  vec3 sum = vec3(0.0);
  float freq = 4.2, tall = 0.011, a = 0.6;
  for (int i = 0; i < 5; i++) {
    vec2 d = vec2(cos(a), sin(a));
    float ph = dot(q, d) * freq + uTime * (1.3 + sqrt(freq) * 0.75) + float(i) * 1.7;
    // Peaked crests, broad troughs.
    float s = exp(sin(ph) - 1.0);
    sum += vec3(s, d * freq * s * cos(ph)) * tall;
    freq *= 1.72; tall *= 0.56; a += 2.17;
  }
  sum *= mix(0.35, 1.9, rough);
  vec2 r = p - uSpout;
  float away = length(r);
  if (away < 2.6) {
    float w = away * 21.0 - uTime * 9.0, near = 0.013 * exp(-away * 1.7);
    sum += vec3(sin(w) * near, normalize(r + 1e-4) * cos(w) * 21.0 * near);
  }
  return sum;
}
`

function build() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.09, metalness: 0, side: THREE.DoubleSide })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: waterTime, uSpout: spoutAt, uOpen: openWater.on, uHorizon: openWater.horizon, uHigh: openWater.high })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 flow;\n${WAVES}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFlow = vec4(flow.xyz, abs(flow.w));
        vUp = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
        vWater = flow.w < 0.0 ? position.xz * 3.5 : (modelMatrix * vec4(transformed, 1.0)).xz;
        transformed.y += (waves(vWater - flow.xy * uTime, flow.z).x - 0.008) * flow.z * 1.6;`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uOpen;\nuniform vec3 uHorizon, uHigh;\n${WAVES}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wave = waves(vWater - vFlow.xy * uTime, vFlow.z);
        // Far away the ripples are finer than a pixel: let them calm instead of glittering.
        float seen = 1.0 - smoothstep(12.0, 60.0, length(vViewPosition));
        float crest = clamp(wave.x * 42.0, 0.0, 1.0);
        vec3 bed = vec3(0.23, 0.17, 0.095), deep = vec3(0.012, 0.07, 0.075);
        diffuseColor.rgb = mix(mix(bed, vec3(0.05, 0.15, 0.13), 0.55), deep, vFlow.w);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.33, 0.31), crest * 0.32 * seen);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 slope = wave.yz * seen;
        if (uOpen > 0.0) {
          vec2 at = vWater - vFlow.xy * uTime;
          float away = length(vViewPosition);
          // The breeze comes in patches and pushes the waves out of step, so no two stretches look alike.
          vec2 bent = at + 2.7 * sin(at.yx * vec2(0.19, 0.23) + 2.1 * sin(at * vec2(0.071, 0.113))) + 0.7 * sin(at.yx * vec2(0.83, 0.67) + 1.7 * sin(at * 0.31));
          float gust = smoothstep(-1.1, 1.5, sin(at.x * 0.083 + 2.3 * sin(at.y * 0.061)) + sin(at.y * 0.107 + at.x * 0.041 + uTime * 0.05));
          vec2 swell = waves(bent * vec2(0.21, 0.17), 1.0).yz * mix(0.14, 0.52, gust) + waves(bent.yx * 0.055 + 9.0, 1.0).zy * 0.35;
          slope = slope * mix(0.45, 1.0, gust) + swell * uOpen * (1.0 - 0.7 * smoothstep(60.0, 320.0, away));
          // A crest leans only so far: glints here and there, not a white mark on every wave.
          slope /= 1.0 + 1.6 * dot(slope, slope) * 8.0;
        }
        normal = normalize((viewMatrix * vec4(normalize(vUp - vec3(slope.x, 0.0, slope.y)), 0.0)).xyz);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{
          vec3 eye = normalize(vViewPosition);
          float glance = 0.03 + 0.97 * pow(1.0 - saturate(dot(normal, eye)), 4.0);
          vec3 sky = vec3(0.35, 0.45, 0.55);
          #if NUM_HEMI_LIGHTS > 0
            sky = hemisphereLights[0].skyColor;
          #endif
          vec3 mirror = sky * 0.55;
          if (uOpen > 0.0) {
            float up = dot(reflect(-eye, normal), (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            mirror = mix(mirror, mix(uHorizon, uHigh, smoothstep(0.02, 0.42, abs(up))), uOpen);
          }
          outgoingLight = mix(outgoingLight, mirror, min(glance, 0.8));
          // White where the water is thrown about.
          outgoingLight += sky * 0.28 * smoothstep(0.66, 1.0, crest) * vFlow.z * seen;
        }
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => 'air-hidup'
  return m
}

let material: THREE.MeshStandardMaterial | null = null
export const waterMaterial = () => (material ??= build())

/** Gives a flat piece of water its behaviour (see above). */
export function withFlow(g: THREE.BufferGeometry, x: number, z: number, restless: number, depth: number) {
  const n = g.getAttribute('position').count
  const f = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) f.set([x, z, restless, depth], i * 4)
  g.setAttribute('flow', new THREE.BufferAttribute(f, 4))
  return g
}

/** A round pool with enough points to heave. */
export function pool(radius: number, restless: number, depth: number, rings = 8, seg = 28) {
  return withFlow(new THREE.RingGeometry(0.001, radius, seg, rings).rotateX(-Math.PI / 2), 0, 0, restless, depth)
}

/** A rectangular pool. */
export function sheet(w: number, d: number, restless: number, depth: number, step = 0.2) {
  return withFlow(new THREE.PlaneGeometry(w, d, Math.ceil(w / step), Math.ceil(d / step)).rotateX(-Math.PI / 2), 0, 0, restless, depth)
}
