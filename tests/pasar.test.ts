import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { wallsAndThings } from '../src/world/madinah/bahanPasar'
import { lampsAt, PASAR_MODEL, SHOP_LAMP_SPOTS } from '../src/world/madinah/pasar'

/** The JSON part of a GLB file. */
function glb(path: string) {
  const b = readFileSync(path)
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'))
}
const strong = (x: number, y: number, z: number) => {
  const out = [0, 0, 0]
  lampsAt(x, y, z, out)
  return Math.hypot(...out)
}

describe('market: materials and shop lamps', () => {
  const now = glb(`public${PASAR_MODEL}`)
  const old = glb('public/models/pasar/pasar.glb')

  it('keeps every node of the first market, and names each part’s material', () => {
    expect(now.nodes.map((n: { name: string }) => n.name).sort()).toEqual(old.nodes.map((n: { name: string }) => n.name).sort())
    const parts = now.meshes.flatMap((m: { primitives: { attributes: Record<string, number> }[] }) => m.primitives).filter((p: { attributes: Record<string, number> }) => '_BAHAN' in p.attributes)
    expect(parts.length).toBeGreaterThan(0)
    for (const p of parts) expect(Object.keys(p.attributes)).toEqual(expect.arrayContaining(['_BAHAN', '_ARAH', 'NORMAL', 'POSITION']))
  })

  it('has two lamps before each of the seven shops', () => {
    expect(SHOP_LAMP_SPOTS).toHaveLength(14)
  })

  it('lights somebody at the counter, less in the middle of the lane, nobody at the masjid', () => {
    const [x, , z] = SHOP_LAMP_SPOTS[0]
    const seller = strong(x + Math.sign(x) * 1.2, 1.35, z)
    const lane = strong(0, 1.35, z)
    expect(seller).toBeGreaterThan(lane * 1.5)
    expect(strong(0, 1.35, 0)).toBe(0)
  })

  it('draws walls and things apart without losing a triangle', () => {
    const g = new THREE.BufferGeometry()
    const corners = 12
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3))
    // Four triangles: wall, wood, wall, clay (the kind is stored in eighths, as in the file).
    g.setAttribute('_bahan', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 4].flatMap((k) => Array(3).fill([k / 7.97, 0, 0, 0]).flat())), 4))
    g.setIndex([...Array(corners).keys()])
    const model = new THREE.Group().add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'Palette' })))
    const drawn: THREE.Mesh[] = []
    const apart = wallsAndThings(model)
    apart.traverse((o) => void ((o as THREE.Mesh).isMesh && drawn.push(o as THREE.Mesh)))
    expect(drawn.map((m) => [...m.geometry.index!.array])).toEqual([[0, 1, 2, 6, 7, 8], [3, 4, 5, 9, 10, 11]])
    // The owner's own model stays as it was read, and a second visit takes the same pieces.
    expect(g.index!.count).toBe(corners)
    expect(wallsAndThings(model)).toBe(apart)
  })
})
