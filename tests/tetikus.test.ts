import { describe, expect, it } from 'vitest'
import { tepi } from '../src/world/madinah/tetikus'

describe('tepi tetingkap (tetikus.ts)', () => {
  for (const lebar of [844, 1280, 1440, 2560])
    it(`diam di tengah dan penuh di hujung, pada ${lebar}`, () => {
      for (const k of [0.08, 0.3, 0.5, 0.7, 0.92]) expect(tepi(lebar * k, lebar)).toBe(0)
      expect(tepi(0, lebar)).toBe(-1)
      expect(tepi(lebar - 1, lebar)).toBe(1)
    })
  it('bermula perlahan, tanpa sentakan', () => {
    let dahulu = 0
    for (let x = 64; x >= 0; x--) {
      const k = -tepi(x, 1280)
      expect(k).toBeGreaterThanOrEqual(dahulu)
      expect(k - dahulu).toBeLessThan(0.04)
      dahulu = k
    }
  })
})
