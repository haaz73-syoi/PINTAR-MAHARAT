import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { playerPosition } from './playerState'
import { useLowQuality } from './worldStore'
import { useGambar } from '../gambar'

/*
 * Date palms: one model built in Blender from the owner's sketch (tools/blender/kurma/kurma.py),
 * drawn as instanced meshes. Every palm has a trunk and crown; some also carry date bunches.
 */
const PALM_MODEL = '/models/alam/kurma-rendah.glb'
/** The same palm with a third of the triangles, for those too far off to tell. */
const PALM_FAR = '/models/alam/kurma-jauh.glb'
const PALM_NEAR = { high: 36, low: 22 }
const TEX = '/textures/madinah/'
/** Palms that carry dates: about three in five, picked by position in the list. */
const bearsFruit = (i: number) => (i * 7) % 5 < 3
/** Date bunches are small: drawn only on palms this near the player (rechecked twice a second). */
const FRUIT_SHOWN = { high: 34, low: 22 }
/** Trunks and crowns are grouped by 60 m cells, so cells out of view (and out of the shadow) are skipped. */
const PALM_CELL = 60

/**
 * Where a palm stands, and how much bigger it is than the model (1 unless told): across, in height, and
 * how much longer its trunk is (the crown then sits higher and keeps its shape).
 */
export type PalmAt = [x: number, z: number, wide?: number, tall?: number, trunk?: number]
/** How high the model's trunk reaches, metres. */
const TRUNK = 2.6

const PALM_TEX = {
  bark: TEX + 'kurma_batang_diff.webp',
  barkN: TEX + 'kurma_batang_nor_gl.webp',
  barkA: TEX + 'kurma_batang_arm.webp',
  frond: TEX + 'kurma_pelepah_diff.webp',
}
// Fetched with everything else when the world opens, not after the palms' turn comes.
useGLTF.preload([PALM_MODEL, PALM_FAR])
useGambar.preload(Object.values(PALM_TEX))

export function Palms({ list }: { list: PalmAt[] }) {
  const low = useLowQuality()
  const [gltf, distant] = useGLTF([PALM_MODEL, PALM_FAR])
  const tex = useGambar(PALM_TEX)
  const parts = useMemo(() => {
    const geo = (name: string) => (gltf.scene.getObjectByName(name) as THREE.Mesh).geometry
    // Own copies of the loaded textures (sharing their images), set up for this model.
    const setUp = (t: THREE.Texture, colour: boolean, wrap: boolean) => {
      const c = t.clone()
      if (wrap) c.wrapS = c.wrapT = THREE.RepeatWrapping
      if (colour) c.colorSpace = THREE.SRGBColorSpace
      c.anisotropy = 8
      c.needsUpdate = true
      return c
    }
    const barkA = setUp(tex.barkA, false, true)
    const bark = new THREE.MeshStandardMaterial({
      map: setUp(tex.bark, true, true),
      normalMap: setUp(tex.barkN, false, true),
      roughnessMap: barkA,
      aoMap: barkA,
      aoMapIntensity: 0.4,
      color: new THREE.Color(1.3, 1.22, 1.12),
      normalScale: new THREE.Vector2(1.3, 1.3),
    })
    // Alpha-tested leaflets, lit on both sides; the shadow follows the leaflets too.
    // Toned down towards the grey-green of leaves that live in dust and sun.
    const frond = new THREE.MeshStandardMaterial({ map: setUp(tex.frond, true, false), color: new THREE.Color(0.8, 0.74, 0.62), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.72 })
    // The leaflet normals point up (set in Blender); keep them on the underside too, so fronds
    // seen from below are lit like the sky-facing side instead of turning black.
    frond.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
      )
    }
    // Golden dates as in the sketch; a little glow keeps them golden in the crown's shade.
    const dates = new THREE.MeshStandardMaterial({ color: '#f2b334', emissive: '#a8620c', emissiveIntensity: 0.35, roughness: 0.4 })
    return [
      { geo: geo('batang'), mat: bark, fruit: false },
      { geo: geo('pelepah'), mat: frond, fruit: false },
      { geo: geo('tandan'), mat: frond, fruit: true },
      { geo: geo('buah'), mat: dates, fruit: true },
    ]
  }, [gltf, tex])
  const farGeo = useMemo(() => parts.map((_, k) => (k < 2 ? (distant.scene.getObjectByName(k ? 'pelepah' : 'batang') as THREE.Mesh).geometry : null)), [distant, parts])
  const cells = useMemo(() => {
    const by = new Map<string, number[]>()
    list.forEach(([x, z], i) => {
      const key = `${Math.floor(x / PALM_CELL)},${Math.floor(z / PALM_CELL)}`
      by.set(key, [...(by.get(key) ?? []), i])
    })
    return [...by.values()]
  }, [list])
  const { matrices, trunks } = useMemo(() => {
    const o = new THREE.Object3D()
    const trunks: THREE.Matrix4[] = []
    const matrices = list.map(([x, z, wide = 1, tall = 1, trunk = 1], i) => {
      const s = 0.9 + ((i * 37) % 10) / 30
      o.position.set(x, 0, z)
      o.rotation.set(((i % 5) - 2) * 0.02, i * 1.7, ((i % 3) - 1) * 0.025)
      o.scale.set(s * wide, s * tall * (0.95 + ((i * 13) % 7) / 40), s * wide)
      o.updateMatrix()
      const crown = o.matrix.clone()
      trunks.push(trunk === 1 ? crown : crown.clone().multiply(new THREE.Matrix4().makeScale(1, trunk, 1)))
      return trunk === 1 ? crown : crown.multiply(new THREE.Matrix4().makeTranslation(0, TRUNK * (trunk - 1), 0))
    })
    return { matrices, trunks }
  }, [list])
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  /** Fills a part's instances with the palms that pass `keep`. */
  const fill = (k: number, keep: (i: number) => boolean) => {
    const mesh = refs.current[k]
    if (!mesh) return
    let n = 0
    ;(k ? matrices : trunks).forEach((m, i) => {
      if (keep(i)) mesh.setMatrixAt(n++, m)
    })
    mesh.count = n
    mesh.visible = n > 0
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }
  const cellRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const nextCheck = useRef(0)
  const shown = useRef<number[]>([])
  useFrame(({ clock }) => {
    // The clock starts from nothing again when the world has waited behind the settings.
    const wait = nextCheck.current - clock.elapsedTime
    if (wait > 0 && wait <= 0.5) return
    nextCheck.current = clock.elapsedTime + 0.5
    const level = low ? 'low' : 'high'
    // Near ones in full, with their dates; the rest, cell by cell, as the lighter model. Only what has
    // changed since the last look is filled again.
    const at = list.map(([x, z]) => {
      const away = Math.hypot(x - playerPosition.x, z - playerPosition.z)
      return (away < PALM_NEAR[level] ? 1 : 0) + (away < FRUIT_SHOWN[level] ? 2 : 0)
    })
    const was = shown.current
    const changed = (i: number) => was[i] !== at[i]
    if (!at.some((_, i) => changed(i))) return
    shown.current = at
    parts.forEach((part, k) => {
      if (part.fruit) return fill(k, (i) => bearsFruit(i) && at[i] > 1)
      fill(k, (i) => at[i] % 2 === 1)
      cells.forEach((cell, c) => {
        const mesh = cellRefs.current[c * parts.length + k]
        if (!mesh || !cell.some(changed)) return
        let n = 0
        for (const i of cell) if (at[i] % 2 === 0) mesh.setMatrixAt(n++, (k ? matrices : trunks)[i])
        mesh.count = n
        mesh.visible = n > 0
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
      })
    })
  })
  // New palms, or a new set of instances: all of them are filled afresh.
  useLayoutEffect(() => {
    shown.current = []
    nextCheck.current = 0
  }, [cells, parts, matrices])
  return (
    <group>
      {cells.map((cell, c) =>
        parts.map((part, k) =>
          part.fruit ? null : (
            <instancedMesh
              key={`${c}-${k}`}
              ref={(m) => {
                cellRefs.current[c * parts.length + k] = m
              }}
              args={[farGeo[k]!, part.mat, cell.length]}
              castShadow
              receiveShadow
            />
          ),
        ),
      )}
      {parts.map((part, k) => (
        <instancedMesh
          key={k}
          ref={(m) => {
            refs.current[k] = m
          }}
          args={[part.geo, part.mat, list.length]}
          castShadow={!part.fruit}
          receiveShadow
        />
      ))}
    </group>
  )
}
