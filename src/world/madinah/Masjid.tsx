import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { DOORS, ease } from './doors'
import { GATES, GATE_FAR_MODEL, GATE_MODEL, MASJID, MASJID_MODEL, insideMasjid, type GateId } from './masjid'
import { playerPosition } from './playerState'

/*
 * Masjid Nabawi and its gates, as the owner built them in Blender (tools/blender/masjid/masjid.py
 * readies the files). The inside (hall, maqsurah, wuduk, carpets) is only drawn when the player
 * is in or next to the mosque: from further out the walls hide it anyway.
 */

/** Beyond this distance a gate is drawn from its light copy (no leaves, chandelier or lattice). */
const GATE_NEAR = 35

function shadows(root: THREE.Object3D, cast: boolean) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.castShadow = cast
    mesh.receiveShadow = true
  })
}

export function MasjidModel() {
  const gltf = useGLTF(MASJID_MODEL)
  const root = useRef<THREE.Group>(null)
  const scene = useMemo(() => {
    // A copy (sharing the meshes) so the loaded original stays as it came.
    const scene = gltf.scene.clone(true)
    for (const o of scene.children) {
      const dalam = o.name.startsWith('Dalam')
      // Inside, the hall roof already shades everything: only the outside casts shadows.
      shadows(o, !dalam)
      o.userData.inside = dalam
    }
    return scene
  }, [gltf])

  useFrame(() => {
    const model = root.current?.children[0]
    if (!model) return
    const show = insideMasjid(playerPosition.x, playerPosition.z, 8)
    for (const o of model.children) if (o.userData.inside) o.visible = show
  })

  return (
    <group ref={root} position={[0, 0, MASJID.centreZ]}>
      <primitive object={scene} dispose={null} />
    </group>
  )
}

/* ---------- the gates ---------- */

const ARABIC: Record<GateId, string> = {
  salam: 'باب السلام',
  rahmah: 'باب الرحمة',
  utara: 'باب المجيدي',
  utara_barat: 'باب عمر',
  utara_timur: 'باب عثمان',
  nisa: 'باب النساء',
}
const LATIN: Record<GateId, string> = {
  salam: 'BAB AL-SALAM',
  rahmah: 'BAB AL-RAHMAH',
  utara: 'BAB AL-MAJIDI',
  utara_barat: 'BAB UMAR',
  utara_timur: 'BAB UTHMAN',
  nisa: "BAB AL-NISA'",
}

/** A name plate in the style of the owner's Bab al-Salam plate: green, gold frame, Arabic name. */
function drawPlaque(id: GateId) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 352
  const g = c.getContext('2d')!
  g.fillStyle = 'rgb(22 66 57)'
  g.fillRect(0, 0, c.width, c.height)
  const frame = (inset: number, colour: string, width: number, r: number) => {
    g.strokeStyle = colour
    g.lineWidth = width
    g.beginPath()
    g.roundRect(inset, inset, c.width - inset * 2, c.height - inset * 2, r)
    g.stroke()
  }
  frame(10, 'rgb(173 117 56)', 4, 18)
  frame(20, 'rgb(233 190 112)', 5, 14)
  frame(30, 'rgb(85 59 39)', 3, 10)
  frame(38, 'rgb(233 190 112)', 2, 8)
  g.fillStyle = 'rgb(233 190 112)'
  for (const [x, y] of [
    [54, 54],
    [714, 54],
    [54, 298],
    [714, 298],
  ])
    g.fillRect(x - 4, y - 4, 8, 8)
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.direction = 'rtl'
  let size = 150
  g.font = `700 ${size}px Amiri`
  const width = g.measureText(ARABIC[id]).width
  if (width > 600) {
    size = Math.floor((size * 600) / width)
    g.font = `700 ${size}px Amiri`
  }
  g.fillText(ARABIC[id], c.width / 2, 205)
  g.direction = 'ltr'
  g.font = '500 30px Alegreya, Georgia, serif'
  g.letterSpacing = '6px'
  g.fillText(LATIN[id], c.width / 2, 288)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  // The plate's UVs follow glTF (image top at v = 0).
  t.flipY = false
  return t
}

interface GateParts {
  id: GateId
  near: THREE.Object3D
  far: THREE.Object3D
}

export function Gates() {
  const near = useGLTF(GATE_MODEL)
  const far = useGLTF(GATE_FAR_MODEL)

  const gates = useMemo<GateParts[]>(() => {
    return GATES.map((g) => {
      const n = near.scene.clone(true)
      const f = far.scene.clone(true)
      // Only the stone body throws a shadow (the passage, lattice and lamp are in its shade).
      shadows(n, false)
      n.traverse((o) => {
        if (/^(Batu_luar|Struktur_melintang|Gerbang_luar|Daun_pintu)/.test(o.name)) o.castShadow = true
      })
      shadows(f, true)
      n.traverse((o) => {
        if (!o.name.startsWith('Engsel')) return
        // The model stands open: that turn (about the vertical) is "fully open".
        o.userData.open = 2 * Math.atan2(o.quaternion.y, o.quaternion.w)
        o.rotation.set(0, 0, 0)
      })
      return { id: g.id, near: n, far: f }
    })
  }, [near, far])

  // Every gate gets its own name plate (the owner's own plate for Bab al-Salam).
  useEffect(() => {
    let live = true
    const made: THREE.Texture[] = []
    document.fonts.load('700 150px Amiri', 'باب').finally(() => {
      if (!live) return
      for (const g of gates) {
        if (g.id === 'salam') continue
        g.near.traverse((o) => {
          const mesh = o as THREE.Mesh
          if (!mesh.isMesh || !o.name.startsWith('Papan_tanda')) return
          const old = mesh.material as THREE.MeshStandardMaterial
          const m = old.clone()
          const t = drawPlaque(g.id)
          made.push(t)
          m.map = t
          mesh.material = m
        })
      }
    })
    return () => {
      live = false
      made.forEach((t) => t.dispose())
    }
  }, [gates])

  const root = useRef<THREE.Group>(null)
  const doors = useMemo(() => GATES.map((g) => DOORS.find((d) => d.gate === g.id)), [])

  useFrame(() => {
    const groups = root.current?.children
    if (!groups) return
    GATES.forEach((g, i) => {
      const [near, far] = groups[i].children
      const close = Math.hypot(g.x - playerPosition.x, g.z - playerPosition.z) < GATE_NEAR
      near.visible = close
      far.visible = !close
      const door = doors[i]
      if (!close || !door) return
      const a = ease(door.t)
      for (const h of near.children) if (h.userData.open !== undefined) h.rotation.y = h.userData.open * a
    })
  })

  return (
    <group ref={root}>
      {GATES.map((g, i) => (
        <group key={g.id} position={[g.x, 0, g.z]} rotation={[0, g.rotY, 0]}>
          <primitive object={gates[i].near} />
          <primitive object={gates[i].far} />
        </group>
      ))}
    </group>
  )
}

useGLTF.preload(MASJID_MODEL)
useGLTF.preload(GATE_MODEL)
useGLTF.preload(GATE_FAR_MODEL)
