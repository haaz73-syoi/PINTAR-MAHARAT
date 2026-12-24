import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { noise } from './adobe'
import { SHADES, type Shade } from './teduh'

/*
 * The shade cloths over the lanes (teduh.ts): sun-faded woven stripes, slack between their ropes,
 * scalloped where the ropes pull, moving a little in the wind. The sun shows through them. Drawn in
 * squares of the city, one draw each.
 */
const WEAVE = '/textures/madinah/khemah_kain_nrm.webp'
const CELL = 70

/** Dyes that have stood in the sun: the cloth and its stripe. */
const TONES: [string, string][] = [
  ['#b4583a', '#e6d3ac'],
  ['#e2cfa6', '#a8512f'],
  ['#3f5f7c', '#dcc8a0'],
  ['#c98f3f', '#ead8b2'],
  ['#6f7b4b', '#e3d2aa'],
  ['#8c3a34', '#d9b26a'],
]

const ROPE = new THREE.Color('#8a6d45').toArray()

const wind = { value: 0 }

function clothGeometry(s: Shade) {
  const nu = 14
  const nv = 10
  const g = new THREE.PlaneGeometry(1, 1, nu, nv)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  const loose: number[] = []
  const color: number[] = []
  const stripe: number[] = []
  const [a, b] = TONES[s.tone % TONES.length].map((c) => new THREE.Color(c))
  const rope = Math.min(0.42, s.span * 0.1)
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2
    const v = p.getY(i) * 2
    const uu = 1 - u * u
    const vv = 1 - v * v
    // Each free edge curves in between its two ropes.
    const across = (u * (s.span / 2 - rope)) * (1 - 0.05 * vv)
    const along = (v * s.wide * 0.5) * (1 - 0.13 * uu)
    const fold = (noise(u * 1.6 + s.seed, v * 3.1, 2.7) - 0.5) * 0.09 + Math.sin(v * 7 + s.seed) * 0.02 * uu
    const y = s.y - s.sag * uu - 0.07 * uu * vv + fold * (0.35 + uu)
    p.setXYZ(i, s.x + (s.alongX ? across : along), y, s.z + (s.alongX ? along : across))
    uv.setXY(i, across, along)
    loose.push(uu * (0.6 + 0.4 * (1 - vv)))
    color.push(a.r, a.g, a.b)
    stripe.push(b.r, b.g, b.b)
  }
  // Laid over x and z by hand, so one of the two ways round needs its faces turned up.
  if (s.alongX) g.setIndex([...g.index!.array].reverse())
  g.computeVertexNormals()
  g.setAttribute('loose', new THREE.Float32BufferAttribute(loose, 1))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setAttribute('stripe', new THREE.Float32BufferAttribute(stripe, 3))
  // Across the cloth from edge to edge, for the stripes.
  g.setAttribute('edge', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => Math.abs((Math.floor(i / (nu + 1)) / nv) * 2 - 1)), 1))
  return g
}

/** The four ropes from the cloth's corners to pegs in the parapets. */
function ropeGeometries(s: Shade) {
  const rope = Math.min(0.42, s.span * 0.1)
  const out: THREE.BufferGeometry[] = []
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      const place = (q: THREE.Vector3, across: number, along: number, y: number) => q.set(s.x + (s.alongX ? across : along), y, s.z + (s.alongX ? along : across))
      place(a, u * (s.span / 2 - rope), v * s.wide * 0.5, s.y)
      place(b, u * (s.span / 2 + 0.1), v * (s.wide * 0.5 + 0.12), s.y + 0.05)
      const g = new THREE.CylinderGeometry(0.012, 0.012, a.distanceTo(b), 4, 1, true)
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()))
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
      // Drawn with the cloth: one plain colour, never loose.
      const n = g.getAttribute('position').count
      const plain = new Float32Array(n * 3).map((_, i) => ROPE[i % 3])
      g.setAttribute('color', new THREE.BufferAttribute(plain, 3))
      g.setAttribute('stripe', new THREE.BufferAttribute(plain.slice(), 3))
      g.setAttribute('loose', new THREE.BufferAttribute(new Float32Array(n), 1))
      g.setAttribute('edge', new THREE.BufferAttribute(new Float32Array(n).fill(0.4), 1))
      out.push(g)
    }
  return out
}

function clothMaterial(weave: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ normalMap: weave, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.95, side: THREE.DoubleSide, vertexColors: true })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float loose;\nattribute float edge;\nattribute vec3 stripe;\nvarying float vEdge;\nvarying vec3 vStripe;\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vEdge = edge;
        vStripe = stripe;
        transformed.y += loose * (0.045 * sin(uWind * 1.3 + position.x * 0.8 + position.z * 1.1) + 0.02 * sin(uWind * 3.1 + position.x * 2.3 - position.z * 1.7));`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vEdge;\nvarying vec3 vStripe;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float soft = fwidth(vEdge) + 0.004;
          float band = smoothstep(0.60 - soft, 0.60 + soft, vEdge) * (1.0 - smoothstep(0.76 - soft, 0.76 + soft, vEdge));
          band += smoothstep(0.83 - soft, 0.83 + soft, vEdge) * (1.0 - smoothstep(0.87 - soft, 0.87 + soft, vEdge));
          band += 1.0 - smoothstep(0.07 - soft, 0.07 + soft, vEdge);
          diffuseColor.rgb = mix(diffuseColor.rgb, vStripe, clamp(band, 0.0, 1.0));
        }`,
      )
      // Seen from below, the sun behind the cloth lights it up.
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.15, 1.0, 0.8) * 0.2 * max(0.0, -dot(normal, directionalLights[0].direction));
        #endif`,
      )
  }
  m.customProgramCacheKey = () => 'teduh'
  return m
}

useTexture.preload(WEAVE)

export function Teduh() {
  const weave = useTexture(WEAVE)
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const cloth = useMemo(() => {
    const t = weave.clone()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1.6, 1.6)
    t.anisotropy = 8
    t.needsUpdate = true
    return clothMaterial(t)
  }, [weave])
  const squares = useMemo(() => {
    const by = new Map<string, Shade[]>()
    for (const s of SHADES) {
      const k = `${Math.floor(s.x / CELL)},${Math.floor(s.z / CELL)}`
      by.set(k, [...(by.get(k) ?? []), s])
    }
    return [...by.values()].map((list) => mergeGeometries([...list.map(clothGeometry), ...list.flatMap(ropeGeometries)])!)
  }, [])
  useFrame(({ clock }) => {
    if (!still) wind.value = clock.elapsedTime
  })
  return (
    <group>
      {squares.map((g, i) => (
        <mesh key={i} name="teduh-kain" geometry={g} material={cloth} castShadow receiveShadow />
      ))}
    </group>
  )
}
