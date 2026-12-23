import { BOUNDS, HALF, LAYOUT } from './layout'

/** The basalt lumps of the two lava fields (harrah): where each lies and its shape. Repeatable, so every visit is the same. */
export interface Rock {
  x: number
  z: number
  size: number
  seed: number
  flat: number
  turn: number
}

export const ROCKS: Rock[] = (() => {
  const out: Rock[] = []
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  for (const side of [-1, 1]) {
    for (let i = 0; i < 500; i++) {
      const x = side < 0 ? BOUNDS.x0 + 28 - r() * 60 : BOUNDS.x1 - 28 + r() * 60
      const z = -HALF - 20 + r() * (LAYOUT.size + 40)
      const size = 0.6 + r() * 2.4
      const seed = r() * 90
      out.push({ x, z, size, seed, flat: 0.45 + r() * 0.4, turn: r() * 6 })
    }
  }
  return out
})()
