import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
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
})
