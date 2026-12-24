import { useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Mat } from './kit'
import { MUD_TEX, mudMaterial } from './mud'

/*
 * Photographed materials (Poly Haven, CC0; see public/textures/madinah/SUMBER.md).
 * Each set has colour, normal and ARM (occlusion, roughness, metal) maps. UVs are
 * in metres, so `metres` is the real size one image covers.
 */
const DIR = '/textures/madinah/'

const SETS = {
  clay: ['clay_plaster', 2.4],
  plaster: ['patterned_clay_plaster', 2.4],
  sandstone: ['sandstone_blocks_08', 3],
  beige: ['beige_wall_001', 3],
  planks: ['weathered_brown_planks', 1.2],
  wood: ['rough_wood', 0.9],
  bark: ['palm_tree_bark', 0.8],
  thatch: ['thatch_roof_angled', 1.1],
  fabric: ['fabric_pattern_07', 1.4],
  ceiling: ['roof_planks', 1.8],
  // Drawn in code by tools/tekstur/masjid_tekstur.py.
  tile: ['star_tiles', 0.9],
  // One prayer rug per picture (UV 0..1), from the owner's reference: tools/tekstur/karpet_dewan.py.
  carpet: ['sejadah', 1],
} as const

/** Carved wooden lattice (mashrabiya), with holes in its alpha; 0.8 m across. */
const LATTICE = 'lattice_diff.webp'
const LATTICE_METRES = 0.8

type SetName = keyof typeof SETS

const paths: Record<string, string> = {}
for (const [key, [file]] of Object.entries(SETS)) {
  paths[`${key}_d`] = `${DIR}${file}_diff.webp`
  paths[`${key}_n`] = `${DIR}${file}_nor_gl.webp`
  paths[`${key}_a`] = `${DIR}${file}_arm.webp`
}
paths.lattice = DIR + LATTICE
Object.assign(paths, MUD_TEX)

/** The materials by name, and the mud's plain version for the low quality setting. */
export type Materials = Record<Mat | 'mudLow', THREE.Material>

/** Darken walls near the ground (splashed dust), in world height, for plastered and stone walls. */
function groundGrime(m: THREE.MeshStandardMaterial, low: number) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY;')
      .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= mix(${low.toFixed(2)}, 1.0, smoothstep(0.0, 1.3, vWorldY));`)
  }
  m.customProgramCacheKey = () => `grime${low}`
}

function latticeMaterial(t: THREE.Texture) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / LATTICE_METRES, 1 / LATTICE_METRES)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.needsUpdate = true
  // Alpha-tested, so its holes also cut the sun's shadow into a star pattern on the floor.
  return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7, vertexColors: true })
}

const cache = new WeakMap<THREE.Texture, Materials>()

/** Builds the materials once per loaded texture set. */
function materialsFor(tex: Record<string, THREE.Texture>): Materials {
  const known = cache.get(tex.clay_d)
  if (known) return known
  {
    const make = (name: SetName, extra: THREE.MeshStandardMaterialParameters = {}) => {
      const metres = SETS[name][1]
      for (const kind of ['d', 'n', 'a']) {
        const t = tex[`${name}_${kind}`]
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set(1 / metres, 1 / metres)
        t.anisotropy = 8
        if (kind === 'd') t.colorSpace = THREE.SRGBColorSpace
        t.needsUpdate = true
      }
      return new THREE.MeshStandardMaterial({
        map: tex[`${name}_d`],
        normalMap: tex[`${name}_n`],
        roughnessMap: tex[`${name}_a`],
        aoMap: tex[`${name}_a`],
        aoMapIntensity: 0.6,
        metalness: 0,
        vertexColors: true,
        ...extra,
      })
    }
    const clay = make('clay', { normalScale: new THREE.Vector2(1.2, 1.2) })
    const plaster = make('plaster')
    const sandstone = make('sandstone')
    const beige = make('beige')
    groundGrime(clay, 0.62)
    groundGrime(plaster, 0.66)
    // Warm cream-gold stone, as in the owner's concept (the photo textures are greyer).
    sandstone.color.setRGB(1.1, 0.98, 0.8)
    sandstone.aoMapIntensity = 0.45
    beige.color.setRGB(1.06, 0.99, 0.86)
    groundGrime(sandstone, 0.72)
    groundGrime(beige, 0.75)
    const fabric = make('fabric')
    // Plain woven cloth: the fabric's weave (normal and roughness) without its printed colours,
    // so cushions and blankets take their own colour from the tint.
    const cloth = new THREE.MeshStandardMaterial({
      normalMap: tex.fabric_n,
      roughnessMap: tex.fabric_a,
      aoMap: tex.fabric_a,
      aoMapIntensity: 0.5,
      normalScale: new THREE.Vector2(1.4, 1.4),
      metalness: 0,
      vertexColors: true,
    })
    const mats: Materials = {
      mud: mudMaterial(tex, false),
      mudLow: mudMaterial(tex, true),
      clay,
      plaster,
      sandstone,
      beige,
      planks: make('planks'),
      wood: make('wood'),
      bark: make('bark'),
      thatch: make('thatch', { side: THREE.DoubleSide }),
      fabric,
      cloth,
      ceiling: make('ceiling', { side: THREE.FrontSide }),
      tile: make('tile', { aoMapIntensity: 0.3 }),
      // Brighter than the picture: the hall is lit only through its doors and lanterns.
      carpet: make('carpet', { color: new THREE.Color(1.5, 1.5, 1.4), aoMapIntensity: 0.25 }),
      lattice: latticeMaterial(tex.lattice),
      brass: new THREE.MeshStandardMaterial({ color: '#b8873a', metalness: 0.85, roughness: 0.38, vertexColors: true }),
      glow: new THREE.MeshStandardMaterial({ color: '#ffd38a', emissive: '#ffb347', emissiveIntensity: 2.2, roughness: 0.6, vertexColors: true }),
      porcelain: new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.18, vertexColors: true }),
      mirror: new THREE.MeshStandardMaterial({ color: '#b9c2c4', metalness: 0.95, roughness: 0.08, vertexColors: true }),
      dome: new THREE.MeshStandardMaterial({ color: '#1f7a4f', metalness: 0.15, roughness: 0.28, vertexColors: true }),
      dark: new THREE.MeshStandardMaterial({ color: '#1c130d', roughness: 1, vertexColors: true }),
      gold: new THREE.MeshStandardMaterial({ color: '#d9a548', metalness: 0.9, roughness: 0.35, vertexColors: true }),
    }
    cache.set(tex.clay_d, mats)
    return mats
  }
}

export function useMadinahPbr(): Materials {
  const tex = useTexture(paths) as Record<string, THREE.Texture>
  return useMemo(() => materialsFor(tex), [tex])
}
