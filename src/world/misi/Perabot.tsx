import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { usePhase } from '../madinah/cahaya'
import type { Perabot as Benda } from './orang'
import { MEJA_TEX, bahanMeja } from './meja/bahan'
import { bukaKedai } from './meja/kedai'
import { useGambar } from '../gambar'
import { stillRef } from '../ringan'
import { Sedia } from '../Sedia'

/*
 * The furniture of the journey out in the world: each teacher's corner, the residents' book cases, the
 * reading stands of the histories. Everything of one corner is one shape per kind of matter, and only the
 * corners near the camera are drawn, so all of them together cost a few draws.
 */
const GLB = '/models/misi/perabot.glb'
const JAUH = 85
/** Where the wick of the small lamp ends, in the lamp's own frame (tools/blender/misi/barang.py). */
const SUMBU = new THREE.Vector3(0.086, 0.121, 0)

const letak = new THREE.Matrix4()
const pusing = new THREE.Quaternion()
const atas = new THREE.Vector3(0, 1, 0)
const skala = new THREE.Vector3()
const titik = new THREE.Vector3()
const matriks = (p: Benda) => letak.compose(titik.set(p.x, p.y, p.z), pusing.setFromAxisAngle(atas, p.turn), skala.setScalar(p.s))

export interface Sudut {
  id: string
  x: number
  z: number
  /** The ground there. */
  y: number
  perabot: Benda[]
}

// One list for good: a new one in every drawing would build all the furniture afresh.
const GAMBAR = { kayu: MEJA_TEX.kayu, kayuN: MEJA_TEX.kayuN, kainN: MEJA_TEX.kainN }

export function Perabot({ sudut }: { sudut: Sudut[] }) {
  const { scene } = useGLTF(GLB)
  const tex = useGambar(GAMBAR)
  const phase = usePhase()
  const { kumpulan, api, buang } = useMemo(() => {
    const kedai = bukaKedai([scene], bahanMeja(tex), true)
    const geometri: THREE.BufferGeometry[] = []
    const nyala: THREE.Vector3[] = []
    const kumpulan = sudut.map((q) => {
      const ikut = new Map<string, THREE.BufferGeometry[]>()
      for (const p of q.perabot) {
        const m = matriks(p).clone()
        if (p.m === 'pelita') nyala.push(SUMBU.clone().applyMatrix4(m).add(titik.set(0, q.y, 0)))
        for (const { geometry, bahan } of kedai.bentuk(p.m)?.bahagian ?? []) {
          const g = geometry.clone().applyMatrix4(m)
          ikut.set(bahan, [...(ikut.get(bahan) ?? []), g])
        }
      }
      const group = new THREE.Group()
      group.name = `Perabot_${q.id}`
      group.position.y = q.y
      group.userData = { x: q.x, z: q.z }
      for (const [bahan, list] of ikut) {
        const g = mergeGeometries(list)!
        for (const x of list) x.dispose()
        geometri.push(g)
        const mesh = new THREE.Mesh(g, kedai.bahan.ambil(bahan))
        mesh.castShadow = mesh.receiveShadow = true
        group.add(mesh)
      }
      return group
    })
    return {
      kumpulan,
      api: nyala,
      buang: () => {
        for (const g of geometri) g.dispose()
        kedai.buang()
      },
    }
  }, [scene, tex, sudut])
  useEffect(() => buang, [buang])

  const kira = useRef(0)
  const semua = useRef<THREE.Group>(null)
  const lidah = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = lidah.current
    if (!m) return
    api.forEach((p, i) => m.setMatrixAt(i, letak.compose(p, pusing.identity(), skala.set(1, 2.3, 1))))
    m.instanceMatrix.needsUpdate = true
    m.computeBoundingSphere()
  }, [api, phase])
  useFrame(({ camera }) => {
    if (kira.current++ % 12) return
    for (const g of semua.current?.children ?? []) g.visible = Math.hypot(camera.position.x - g.userData.x, camera.position.z - g.userData.z) < JAUH
  })
  return (
    <Sedia>
      <group ref={stillRef}>
        <group ref={semua}>
          {kumpulan.map((g) => (
            <primitive key={g.name} object={g} />
          ))}
        </group>
      </group>
      {phase !== 'day' && api.length > 0 && (
        <instancedMesh ref={lidah} args={[undefined, undefined, api.length]}>
          <sphereGeometry args={[0.0095, 10, 8]} />
          <meshBasicMaterial color="#ffcf87" toneMapped={false} />
        </instancedMesh>
      )}
    </Sedia>
  )
}
