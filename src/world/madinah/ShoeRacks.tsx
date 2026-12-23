import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { GATES } from './masjid'
import { playerPosition } from './playerState'
import { RACKS, RACK_SIZE, useShoes, type ShoeRack } from './shoes'

/*
 * The numbered shoe racks of Masjid Nabawi and the sandals in them. The model has no numbers:
 * they are written here, Arabic digits and ours, as on the masjid's own racks.
 */

export const RACK_MODEL = '/models/masjid/rak-kasut-v1.glb'
/** Racks further than this are not drawn; the shoes in them go sooner. */
const SEEN = 75
const SHOES_SEEN = 30

/** Three browns of leather (the sandal's own texture is light). */
const LEATHER = ['#a5673f', '#6e4429', '#bd8450']
const PLAYER_LEATHER = '#b0713f'

const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d)))

/** The mesh of that name with its own place built into the points (stored compressed in the file). */
function plain(scene: THREE.Object3D, name: string) {
  scene.updateMatrixWorld(true)
  let found: THREE.Mesh | null = null
  scene.getObjectByName(name)?.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !found) found = o as THREE.Mesh
  })
  const mesh = found as THREE.Mesh | null
  if (!mesh) throw new Error(`rak-kasut: no ${name}`)
  const src = mesh.geometry
  const g = new THREE.BufferGeometry()
  for (const key of ['position', 'normal', 'uv']) {
    const a = src.getAttribute(key)
    const out = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k)
    g.setAttribute(key, new THREE.BufferAttribute(out, a.itemSize))
  }
  g.setIndex(src.index)
  g.applyMatrix4(mesh.matrixWorld)
  return { geometry: g, material: mesh.material as THREE.MeshStandardMaterial }
}

/* ---------- numbers ---------- */

const COLS = 8
const CELL = [256, 128] as const
const ROWS = Math.ceil((RACKS.length * 2) / COLS)

/** One picture with every number: for each rack a front cell ("5-٥") and a side cell (٥ over 5). */
function drawNumbers(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!
  g.clearRect(0, 0, c.width, c.height)
  g.fillStyle = '#1c130c'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const at = (k: number) => [((k % COLS) + 0.5) * CELL[0], (Math.floor(k / COLS) + 0.5) * CELL[1]]
  RACKS.forEach((r, i) => {
    const [fx, fy] = at(i * 2)
    g.font = '700 104px Amiri, serif'
    g.fillText(String(r.no), fx - 62, fy + 4)
    g.fillText('-', fx, fy)
    g.font = '700 104px Amiri, serif'
    g.fillText(arabicDigits(r.no), fx + 62, fy + 2)
    // On its side in the cell, so both lines have room: turned back by the plane's corners.
    const [sx, sy] = at(i * 2 + 1)
    g.save()
    g.translate(sx, sy)
    g.rotate(-Math.PI / 2)
    g.font = '700 104px Amiri, serif'
    g.fillText(arabicDigits(r.no), 0, -60)
    g.font = '700 104px Amiri, serif'
    g.fillText(String(r.no), 0, 56)
    g.restore()
  })
}

/** Flat panels carrying the numbers of these racks, in world space. */
function numberPlanes(racks: ShoeRack[]) {
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const m = new THREE.Matrix4()
  const v = new THREE.Vector3()
  const quad = (r: ShoeRack, cell: number, turned: boolean, centre: [number, number, number], w: number, h: number, yaw: number) => {
    m.makeRotationY(r.rotY).setPosition(r.x, r.y, r.z)
    const local = new THREE.Matrix4().makeRotationY(yaw).setPosition(...centre)
    m.multiply(local)
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m)
    const u0 = (cell % COLS) / COLS
    const v1 = 1 - Math.floor(cell / COLS) / ROWS
    const u1 = u0 + 1 / COLS
    const v0 = v1 - 1 / ROWS
    const base = pos.length / 3
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]
    // The side cell was drawn turned a quarter to the left.
    const uvs = turned
      ? [
          [u1, v0],
          [u1, v1],
          [u0, v1],
          [u0, v0],
        ]
      : [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ]
    corners.forEach(([cx, cy], k) => {
      v.set((cx * w) / 2, (cy * h) / 2, 0).applyMatrix4(m)
      pos.push(v.x, v.y, v.z)
      nor.push(n.x, n.y, n.z)
      uv.push(uvs[k][0], uvs[k][1])
    })
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  for (const r of racks) {
    const i = RACKS.indexOf(r) * 2
    const size = RACK_SIZE[r.tall ? 'tall' : 'low']
    const top = 0.05 + size.rows * size.rh + 0.022
    quad(r, i, false, [0, top + 0.105, -size.d / 2 + 0.032], 0.5, 0.25, 0)
    for (const s of [-1, 1]) quad(r, i + 1, true, [s * (size.w / 2 + 0.0015), top * (r.tall ? 0.72 : 0.56), 0], 0.3, 0.6, (s * Math.PI) / 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

/* ---------- shoes on the shelves ---------- */

const PER_ROW = 4

/** Where a pair stands in a rack: shelf (from the bottom) and place along it. */
function shoePlace(r: ShoeRack, row: number, col: number, turn: number, out: THREE.Matrix4) {
  const size = RACK_SIZE[r.tall ? 'tall' : 'low']
  const step = (size.w - 0.08) / PER_ROW
  const local = new THREE.Matrix4().makeRotationY(turn).setPosition((col - (PER_ROW - 1) / 2) * step, 0.05 + row * size.rh + 0.023, 0.025)
  return out.makeRotationY(r.rotY).setPosition(r.x, r.y, r.z).multiply(local)
}

/** The place kept free for the player's pair: about hand height. */
const ownPlace = (r: ShoeRack) => ({ row: r.tall ? 3 : 2, col: 2 })

/** The same everyday mix on every visit: some places full, some empty. */
function others(racks: ShoeRack[]) {
  const list: { m: THREE.Matrix4; colour: string }[] = []
  for (const r of racks) {
    const size = RACK_SIZE[r.tall ? 'tall' : 'low']
    const own = ownPlace(r)
    for (let row = 0; row < size.rows; row++)
      for (let col = 0; col < PER_ROW; col++) {
        if (row === own.row && col === own.col) continue
        const k = Math.abs(Math.sin(r.no * 91.7 + row * 37.3 + col * 12.9) * 4375.85) % 1
        if (k > 0.42) continue
        list.push({ m: shoePlace(r, row, col, (k - 0.2) * 0.5, new THREE.Matrix4()), colour: LEATHER[Math.floor(k * 70) % 3] })
      }
  }
  return list
}

interface Site {
  x: number
  z: number
  racks: ShoeRack[]
}

/** One group for each gate and one for the pillars inside, each drawn only when near. */
const SITES: Site[] = [
  ...GATES.map((g) => ({ x: g.x, z: g.z, racks: RACKS.filter((r) => r.gate === g.id) })),
  { x: -10.75, z: -4, racks: RACKS.filter((r) => !r.gate) },
]

const matrixOf = (r: ShoeRack) => new THREE.Matrix4().makeRotationY(r.rotY).setPosition(r.x, r.y, r.z)

function fill(mesh: THREE.InstancedMesh | null, matrices: THREE.Matrix4[], colours?: string[]) {
  if (!mesh) return
  const c = new THREE.Color()
  matrices.forEach((m, i) => {
    mesh.setMatrixAt(i, m)
    if (colours) mesh.setColorAt(i, c.set(colours[i]))
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}

export function ShoeRacks() {
  const gltf = useGLTF(RACK_MODEL)
  const parts = useMemo(
    () => ({ low: plain(gltf.scene, 'RakRendah'), tall: plain(gltf.scene, 'RakTinggi'), shoes: plain(gltf.scene, 'Kasut') }),
    [gltf],
  )
  const numbers = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = COLS * CELL[0]
    canvas.height = ROWS * CELL[1]
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    const material = new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })
    const draw = () => {
      drawNumbers(canvas)
      map.needsUpdate = true
    }
    return { draw, material }
  }, [])
  useEffect(() => {
    let live = true
    numbers.draw()
    // Again once the lettering has arrived.
    Promise.all([document.fonts.load('700 104px Amiri', '٠١٢٣'), document.fonts.load('700 104px Amiri', '0123')]).finally(() => live && numbers.draw())
    return () => {
      live = false
    }
  }, [numbers])
  const sites = useMemo(() => SITES.map((s) => ({ ...s, planes: numberPlanes(s.racks), shoes: others(s.racks) })), [])

  const root = useRef<THREE.Group>(null)
  useFrame(() => {
    root.current?.children.forEach((g, i) => {
      const s = SITES[i]
      const d = Math.hypot(s.x - playerPosition.x, s.z - playerPosition.z)
      g.visible = d < SEEN
      g.children[g.children.length - 1].visible = d < SHOES_SEEN
    })
  })

  const storedIn = useShoes((s) => s.storedIn)
  const mine = useMemo(() => {
    const rack = RACKS.find((r) => r.no === storedIn)
    if (!rack) return null
    const p = ownPlace(rack)
    return shoePlace(rack, p.row, p.col, 0.06, new THREE.Matrix4())
  }, [storedIn])
  const mineMaterial = useMemo(() => {
    const m = parts.shoes.material.clone()
    m.color.set(PLAYER_LEATHER)
    return m
  }, [parts])

  return (
    <>
      <group ref={root}>
        {sites.map((s, i) => {
          const body = s.racks[0].tall ? parts.tall : parts.low
          return (
            <group key={i}>
              <instancedMesh
                args={[body.geometry, body.material, s.racks.length]}
                castShadow
                receiveShadow
                ref={(m) => fill(m, s.racks.map(matrixOf))}
              />
              <mesh geometry={s.planes} material={numbers.material} receiveShadow />
              <instancedMesh
                args={[parts.shoes.geometry, parts.shoes.material, s.shoes.length]}
                receiveShadow
                ref={(m) =>
                  fill(
                    m,
                    s.shoes.map((k) => k.m),
                    s.shoes.map((k) => k.colour),
                  )
                }
              />
            </group>
          )
        })}
      </group>
      {mine && <mesh geometry={parts.shoes.geometry} material={mineMaterial} matrix={mine} matrixAutoUpdate={false} receiveShadow />}
    </>
  )
}

useGLTF.preload(RACK_MODEL)
