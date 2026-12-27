import { useEffect, useMemo, useState } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useWorldReady } from '../madinah/ready'
import { MIRROR, cityUniforms } from './bahan'
import { useGambar } from '../gambar'

/*
 * The Kaabah, to its real measures and facing its real way (tools/kota/kaabah): the woven kiswah in its
 * folds, the embroidered belt and verses, the curtain drawn open over the golden door, the Black Stone in
 * its silver, the Yamani corner, the marble foot with its 41 rings, the spout, Hijr Ismail, Maqam Ibrahim,
 * and the white rings of the mataf. The verses are set from the text in tools/kota/kaabah/ayat.json.
 */
const MODEL = '/models/kota/kaabah.glb'
const DIR = '/textures/kota/kaabah/'
const LIGHT = { sulam: `${DIR}sulam-rendah.webp`, pintu: `${DIR}pintu-rendah.webp`, tenun: `${DIR}tenun.webp` }
const FINE = { sulam: `${DIR}sulam.webp`, sulamN: `${DIR}sulam-n.webp`, pintu: `${DIR}pintu.webp`, pintuN: `${DIR}pintu-n.webp` }

/** In the court (the pack's middle of the mosque is at -5, 0). The door looks north-east. */
const AT: [number, number, number] = [-8.26, 0.053, 0]
const TURN = (28 * Math.PI) / 180

type Name = 'tenun' | 'sulam' | 'pintu' | 'emas' | 'perak' | 'marmar' | 'hiasan' | 'batu' | 'hajar' | 'mataf' | 'lampu'

const HEAD = /* glsl */ `
#include <common>
varying vec3 vAt;
uniform float uNight;
float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft21(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + 1.0), f.x), f.y);
}
float veins(vec2 p) {
  float a = soft21(p * 0.9) + 0.5 * soft21(p * 2.1 + 7.0) + 0.25 * soft21(p * 4.7 + 3.0);
  return smoothstep(0.0, 0.09, abs(a - 0.86));
}
`
const SKY = 'float skySeen = 1.0;\n'
/** Bare metal shows the court about it: pale floor below, the dark arcades at eye level, the sky above. */
const METAL = /* glsl */ `
{
  vec3 eye = normalize(vViewPosition);
  vec3 back = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
  vec3 sky = vec3(0.6), floorLit = vec3(0.4);
  #if NUM_HEMI_LIGHTS > 0
    sky = hemisphereLights[0].skyColor;
    floorLit = hemisphereLights[0].skyColor * vec3(0.62, 0.6, 0.56);
  #endif
  float up = back.y + 0.05 * sin(atan(back.z, back.x) * 7.0);
  vec3 seen = mix(floorLit, sky * 0.16, smoothstep(-0.34, -0.06, up));
  seen = mix(seen, sky * 1.15, smoothstep(0.1, 0.42, up));
  seen = mix(seen, sky * 0.55, smoothstep(0.6, 1.0, up));
  outgoingLight += seen * diffuseColor.rgb * metalnessFactor;
}
`

interface Recipe {
  colour?: string
  rough?: string
  glow?: string
  /** Shine: 'metal' for gold and silver plate, true for polished stone and thread. */
  mirror?: boolean | 'metal'
}

function touch(m: THREE.MeshStandardMaterial, name: Name, r: Recipe) {
  m.name = `Kaabah-${name}`
  // The packed model counts in steps of its own: this brings them back to metres.
  m.userData.place = { value: new THREE.Matrix4() }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = cityUniforms.uNight
    sh.uniforms.uPlace = m.userData.place
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nuniform mat4 uPlace;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (uPlace * vec4(transformed, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', HEAD)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${r.colour ?? ''}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${r.rough ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${r.glow ?? ''}`)
      .replace('#include <opaque_fragment>', `${r.mirror === 'metal' ? METAL : r.mirror ? SKY + MIRROR : ''}\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `kaabah-${name}`
  return m
}

/** Gold and silver thread shine where the cloth between them does not. */
const THREAD = 'float thread = smoothstep(0.03, 0.2, diffuseColor.r); roughnessFactor = mix(0.86, 0.4, thread); metalnessFactor = 0.5 * thread;'
const MARBLE = /* glsl */ `
  vec2 on = vec2(vAt.x + vAt.z * 0.6, vAt.y + vAt.z * 0.8 - vAt.x * 0.3);
  diffuseColor.rgb *= mix(vec3(0.86, 0.87, 0.88), vec3(1.0), veins(on * 1.3)) * (0.95 + 0.07 * soft21(on * 3.0));
`

function materials(low: boolean): Record<Name, THREE.MeshStandardMaterial> {
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p)
  return {
    // Black silk: the woven words are a little lighter than the ground, and catch the light at a slant.
    tenun: touch(std({ color: '#50535f', roughness: 0.62, side: THREE.DoubleSide }), 'tenun', {
      rough: 'roughnessFactor = 0.42 + 0.3 * smoothstep(0.15, 0.5, texture2D(map, vMapUv).g);',
      glow: `{
        float slant = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.6);
        totalEmissiveRadiance += diffuseColor.rgb * slant * mix(1.3, 0.25, uNight);
      }`,
    }),
    sulam: touch(std({ roughness: 0.6 }), 'sulam', { rough: THREAD, glow: 'totalEmissiveRadiance += diffuseColor.rgb * thread * (0.06 + 0.62 * uNight);', mirror: true }),
    pintu: touch(std({ roughness: 0.6, side: THREE.DoubleSide }), 'pintu', { rough: THREAD, glow: 'totalEmissiveRadiance += diffuseColor.rgb * thread * (0.05 + 0.5 * uNight);', mirror: true }),
    emas: touch(std({ color: '#d9ad58', roughness: 0.34, metalness: 0.78 }), 'emas', { mirror: 'metal' }),
    perak: touch(std({ color: '#b9bcc0', roughness: 0.27, metalness: 0.94, side: THREE.DoubleSide }), 'perak', { mirror: 'metal' }),
    marmar: touch(std({ color: '#e9e6df', roughness: 0.38 }), 'marmar', { colour: MARBLE, mirror: true }),
    hiasan: touch(std({ color: '#b9ad98', roughness: 0.34 }), 'hiasan', { colour: MARBLE, mirror: true }),
    // The house's own stone, seen where the cloth is cut away: great grey blocks.
    batu: touch(std({ color: '#7f7a73', roughness: 0.75, side: THREE.DoubleSide }), 'batu', {
      colour: `{
        float row = floor(vAt.y / 0.42), along = vAt.x + vAt.z + mod(row, 2.0) * 0.45;
        vec2 cell = vec2(fract(along / 0.9), fract(vAt.y / 0.42));
        float seam = smoothstep(0.0, 0.03, min(cell.x, 1.0 - cell.x)) * smoothstep(0.0, 0.05, min(cell.y, 1.0 - cell.y));
        diffuseColor.rgb *= mix(0.5, 1.0, seam) * (0.8 + 0.3 * hash21(vec2(floor(along / 0.9), row))) * (0.85 + 0.3 * soft21(vec2(along, vAt.y) * 9.0));
      }`,
    }),
    hajar: touch(std({ color: '#1d1512', roughness: 0.22 }), 'hajar', { mirror: true }),
    // White marble laid in rings about the house.
    mataf: touch(std({ color: '#e4e0d7', roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), 'mataf', {
      colour: `{
        float far = length(vAt.xz), ring = far / 0.92, row = floor(ring);
        float many = floor(6.2832 * (row + 0.5) * 0.92 / 1.25), turn = (atan(vAt.z, vAt.x) / 6.2832 + 0.5) * many + mod(row, 2.0) * 0.5;
        vec2 cell = vec2(fract(turn), fract(ring));
        vec2 wide = vec2(1.25, 0.92) * min(cell, 1.0 - cell);
        float px = length(fwidth(vAt.xz)) * 0.7;
        float seam = smoothstep(0.004, 0.011 + px, min(wide.x, wide.y));
        float shade = 0.955 + 0.06 * hash21(vec2(floor(turn), row));
        float near = max(abs(vAt.x) - 5.4, abs(vAt.z) - 6.2);
        diffuseColor.rgb *= mix(mix(0.72, 0.93, smoothstep(0.02, 0.2, px)), 1.0, seam) * shade * mix(0.93, 1.0, veins(vAt.xz * 0.8 + floor(turn) * 3.1));
        // Soft shade at the foot of the house.
        diffuseColor.rgb *= mix(0.6, 1.0, smoothstep(-0.2, 1.6, near));
        // A darker band closes the rings.
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.49, 0.47), step(19.9, far) * step(far, 20.35));
      }`,
      mirror: !low,
    }),
    lampu: touch(std({ color: '#fff3d4', roughness: 0.5 }), 'lampu', { glow: 'totalEmissiveRadiance += vec3(1.0, 0.86, 0.6) * (0.12 + 2.1 * uNight);' }),
  }
}

function setUp(t: THREE.Texture, colour: boolean, low: boolean) {
  t.flipY = false
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = low ? 4 : 16
  t.needsUpdate = true
  return t
}

function dress(m: THREE.MeshStandardMaterial, map: THREE.Texture, normalMap: THREE.Texture) {
  m.map = map
  m.normalMap = normalMap
  m.needsUpdate = true
}

export function Kaabah({ low }: { low: boolean }) {
  const { scene } = useGLTF(MODEL)
  const tex = useGambar(LIGHT)
  const mats = useMemo(() => {
    const m = materials(low)
    m.sulam.map = setUp(tex.sulam, true, low)
    m.pintu.map = setUp(tex.pintu, true, low)
    const weave = setUp(tex.tenun, true, low)
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping
    m.tenun.map = weave
    if (!low) {
      m.tenun.bumpMap = weave
      m.tenun.bumpScale = 0.6
    }
    return m
  }, [tex, low])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])

  // The fine embroidery comes once the world is open, so nobody waits for it at the door.
  const opened = useWorldReady((s) => s.opened)
  const [fine, setFine] = useState<Record<keyof typeof FINE, THREE.Texture> | null>(null)
  useEffect(() => {
    if (low || !opened || fine) return
    let live = true
    const loader = new THREE.TextureLoader()
    const names = Object.keys(FINE) as (keyof typeof FINE)[]
    Promise.all(names.map((n) => loader.loadAsync(FINE[n])))
      .then((list) => {
        if (live) setFine(Object.fromEntries(list.map((t, i) => [names[i], setUp(t, !names[i].endsWith('N'), low)])) as Record<keyof typeof FINE, THREE.Texture>)
      })
      .catch(() => {}) // Without them the lighter ones stay.
    return () => {
      live = false
    }
  }, [low, opened, fine])
  useEffect(() => {
    if (!fine || low) return
    dress(mats.sulam, fine.sulam, fine.sulamN)
    dress(mats.pintu, fine.pintu, fine.pintuN)
  }, [fine, mats, low])
  useEffect(
    () => () => {
      if (fine) Object.values(fine).forEach((t) => t.dispose())
    },
    [fine],
  )

  const house = useMemo(() => {
    const g = new THREE.Group()
    g.name = 'kaabah'
    scene.updateMatrixWorld(true)
    scene.traverse((o) => {
      const from = o as THREE.Mesh
      if (!from.isMesh) return
      const name = (from.material as THREE.Material).name.split('.')[0] as Name
      const mesh = new THREE.Mesh(from.geometry, mats[name])
      ;(mats[name].userData.place as { value: THREE.Matrix4 }).value.copy(from.matrixWorld)
      mesh.name = `kaabah-${name}`
      mesh.applyMatrix4(from.matrixWorld)
      mesh.castShadow = name !== 'mataf' && name !== 'sulam' && name !== 'lampu'
      mesh.receiveShadow = name !== 'lampu'
      g.add(mesh)
    })
    return g
  }, [scene, mats])
  // Leaving Makkah lets go of it all.
  useEffect(
    () => () => {
      useGLTF.clear(MODEL)
      Object.values(LIGHT).forEach((url) => useGambar.clear(url))
      Object.values(tex).forEach((t) => t.dispose())
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    },
    [scene, tex],
  )
  return <primitive object={house} position={AT} rotation-y={TURN} />
}
