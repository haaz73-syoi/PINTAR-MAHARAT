import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useLessMotion } from '../app/settings'
import { HORIZON_COLOR, MOON_DIRECTION, SUN_DIRECTION } from './atmosphere'

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
    gl_Position.z = gl_Position.w; // always behind everything
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  #ifdef CLOUDS
    uniform sampler2D tCloud;
    uniform vec3 uCloud;
    uniform vec3 uCloudShade;
    uniform float uCover;
    uniform float uDrift;
  #endif
  varying vec3 vDir;

  float disc(vec3 dir, vec3 centre, float cosRadius) {
    return smoothstep(cosRadius - 0.00012, cosRadius + 0.00012, dot(dir, centre));
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;

    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
    col = mix(col, uZenith, smoothstep(0.12, 0.7, h));

    float sun = max(dot(dir, uSunDir), 0.0);
    col += uGlow * (pow(sun, 6.0) * 0.55 + pow(sun, 90.0) * 1.2);
    col += vec3(1.6, 1.2, 0.8) * disc(dir, uSunDir, 0.99985);

    // A crescent: a disc with a slightly offset disc taken away. The lit
    // edge faces the sun, so the shadow disc is pushed away from it.
    vec3 awayFromSun = normalize(uMoonDir - uSunDir);
    vec3 shadowDir = normalize(uMoonDir + awayFromSun * 0.014);
    float crescent = disc(dir, uMoonDir, 0.99975) * (1.0 - disc(dir, shadowDir, 0.99975));
    col += vec3(1.5, 1.35, 1.05) * crescent;

    #ifdef CLOUDS
      if (h > 0.015) {
        // A flat layer high overhead, so clouds draw together towards the horizon. Two looks at one
        // picture: broad banks, and the fibres the wind combs out of them.
        vec2 at = dir.xz / (h + 0.11);
        vec2 way = vec2(uDrift, uDrift * 0.35);
        vec2 warp = texture2D(tCloud, at * 0.045 + way * 0.5).rg - 0.5;
        float bank = texture2D(tCloud, at * vec2(0.052, 0.085) + warp * 0.10 + way).r;
        vec2 fine = texture2D(tCloud, at * vec2(0.17, 0.42) + warp * 0.35 + way * 1.6).rg;
        float body = bank * 0.74 + fine.r * 0.26;
        float veil = smoothstep(uCover, uCover + 0.30, body) * (0.62 + 0.38 * fine.g);
        // Thin at the edges and lit through; a little grey where the bank is deep.
        vec3 lit = mix(uCloud, uCloudShade, smoothstep(uCover + 0.16, uCover + 0.44, body) * 0.55);
        lit += uGlow * pow(sun, 10.0) * 0.5;
        col = mix(col, lit, veil * 0.80 * smoothstep(0.015, 0.16, h));
      }
    #endif

    col = mix(col, uHorizon * 0.85, smoothstep(0.0, -0.08, h));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export interface SkyPalette {
  zenith: string
  mid: string
  horizon: string
  glow: string
  sun: THREE.Vector3
  moon: THREE.Vector3
  /** High thin clouds: their colour, their shaded side, and how much sky they leave (0.4 much cloud, 0.7 almost none). */
  clouds?: { lit: string; shade: string; clear: number }
}

/** How far the wind has carried the clouds. */
const drift = { value: 0 }

/** Soft noise that repeats at its edges, made once: R broad billows, G finer ones. */
let cloudPicture: THREE.DataTexture | null = null
function cloudTexture() {
  if (cloudPicture) return cloudPicture
  const n = 256
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const layer = (first: number, octaves: number) => {
    const out = new Float32Array(n * n)
    let weight = 1
    let total = 0
    for (let o = 0, cells = first; o < octaves; o++, cells *= 2) {
      const grid = Float32Array.from({ length: cells * cells }, rnd)
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const u = (x / n) * cells
          const v = (y / n) * cells
          const i = Math.floor(u)
          const j = Math.floor(v)
          const a = (u - i) ** 2 * (3 - 2 * (u - i))
          const b = (v - j) ** 2 * (3 - 2 * (v - j))
          const g = (p: number, q: number) => grid[(q % cells) * cells + (p % cells)]
          out[y * n + x] += weight * ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b)
        }
      total += weight
      weight *= 0.52
    }
    return out.map((q) => q / total)
  }
  const broad = layer(5, 6)
  const fine = layer(11, 5)
  const data = new Uint8Array(n * n * 4)
  // Stretched so the picture uses its whole range.
  const wide = (q: number) => Math.max(0, Math.min(255, ((q - 0.5) * 1.7 + 0.5) * 255))
  for (let i = 0; i < n * n; i++) data.set([wide(broad[i]), wide(fine[i]), 0, 255], i * 4)
  const t = new THREE.DataTexture(data, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return (cloudPicture = t)
}

const DUSK: SkyPalette = {
  zenith: '#121a38',
  mid: '#4a3f66',
  horizon: HORIZON_COLOR,
  glow: '#ffb070',
  sun: SUN_DIRECTION,
  moon: MOON_DIRECTION,
}

/** The sky dome. Without a palette it is the dusk sky of the menu and the character stage. */
export function DuskSky({ palette = DUSK }: { palette?: SkyPalette }) {
  const uniforms = useMemo(
    () => ({
      uZenith: { value: new THREE.Color(palette.zenith) },
      uMid: { value: new THREE.Color(palette.mid) },
      uHorizon: { value: new THREE.Color(palette.horizon) },
      uGlow: { value: new THREE.Color(palette.glow) },
      uSunDir: { value: palette.sun },
      uMoonDir: { value: palette.moon },
      ...(palette.clouds && {
        tCloud: { value: cloudTexture() },
        uCloud: { value: new THREE.Color(palette.clouds.lit) },
        uCloudShade: { value: new THREE.Color(palette.clouds.shade) },
        uCover: { value: palette.clouds.clear },
        uDrift: drift,
      }),
    }),
    [palette],
  )
  const still = useLessMotion()
  useFrame(({ clock }) => {
    if (!still) drift.value = clock.elapsedTime * 0.0007
  })

  return (
    // Drawn after everything solid, so only the sky that shows is reckoned.
    <mesh scale={900} renderOrder={1}>
      <sphereGeometry args={[1, 48, 24]} />
      <shaderMaterial
        key={palette.clouds ? 'clouds' : 'clear'}
        defines={palette.clouds ? { CLOUDS: '' } : {}}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  )
}
