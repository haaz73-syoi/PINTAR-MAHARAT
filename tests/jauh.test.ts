import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { V2_SITES } from '../src/world/madinah/tapakV2'

interface Glb {
  nodes: { mesh?: number; matrix?: number[]; translation?: number[]; scale?: number[] }[]
  meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[]
  accessors: { count: number }[]
}
const glb = (path: string): Glb => {
  const b = readFileSync(path)
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'))
}

describe('places seen from afar', () => {
  const drawn = V2_SITES.filter((s) => !s.backdrop)

  it('every place has its far shape: nothing appears before one’s eyes', () => {
    for (const s of drawn) {
      expect(s.farModel, s.key).not.toBeNull()
      expect(existsSync(`public${s.farModel}`), s.key).toBe(true)
    }
  })

  it('is one light, coloured drawing each', () => {
    let bytes = 0
    for (const url of new Set(drawn.map((s) => s.farModel!))) {
      const g = glb(`public${url}`)
      const parts = g.meshes.flatMap((m) => m.primitives)
      expect(parts, url).toHaveLength(1)
      expect(parts[0].attributes, url).toHaveProperty('COLOR_0')
      expect(g.accessors[parts[0].indices].count / 3, url).toBeLessThan(27_000)
      bytes += statSync(`public${url}`).size
    }
    expect(bytes).toBeLessThan(1_400_000)
  })
})
