import { HOUSES, houseBox, houseRandom } from './layout'

/*
 * Cloths strung over the narrow lanes between two houses, for shade. Where each hangs comes from the
 * plan of the houses themselves, so they are always tied to two real walls. They hang above anyone's
 * head, a camel's rider included. Drawn by Teduh.tsx.
 */
export interface Shade {
  /** The middle of the cloth (m), and its height where it is tied. */
  x: number
  z: number
  y: number
  /** Across the lane (between the walls) and along it. */
  span: number
  wide: number
  /** Does the lane's width run along x? */
  alongX: boolean
  sag: number
  tone: number
  seed: number
}

/** Lanes of this width are shaded; wider ones are streets. */
const LANE = [2, 6.9]

export const SHADES: Shade[] = (() => {
  const blocks = HOUSES.map((p) => ({ ...houseBox(p, -p.W / 2, p.W / 2, p.bz0, p.bz1, p.H), i: p.i }))
  const out: Shade[] = []
  for (const alongX of [true, false]) {
    const [n0, n1, u0, u1] = alongX ? (['minX', 'maxX', 'minZ', 'maxZ'] as const) : (['minZ', 'maxZ', 'minX', 'maxX'] as const)
    for (const a of blocks)
      for (const b of blocks) {
        const gap = b[n0] - a[n1]
        if (a === b || gap < LANE[0] || gap > LANE[1]) continue
        const from = Math.max(a[u0], b[u0]) + 0.5
        const to = Math.min(a[u1], b[u1]) - 0.5
        if (to - from < 1.8) continue
        // Nothing may stand between the two walls.
        if (blocks.some((c) => c !== a && c !== b && c[n1] > a[n1] + 0.1 && c[n0] < b[n0] - 0.1 && c[u1] > from && c[u0] < to)) continue
        const seed = a.i * 31 + b.i
        // A lane is never roofed over: a cloth, a stretch of sky, another cloth.
        let at = from + houseRandom(seed, 1) * 0.6
        for (let k = 0; k < 3; k++) {
          const wide = 1.5 + houseRandom(seed, 10 + k) * 1.2
          if (at + wide > to) break
          const mid = at + wide / 2
          const across = (a[n1] + b[n0]) / 2
          out.push({
            x: alongX ? across : mid,
            z: alongX ? mid : across,
            y: Math.min(a.height, b.height) + 0.2 + houseRandom(seed, 20 + k) * 0.16,
            span: gap + 0.12,
            wide,
            alongX,
            sag: Math.min(0.36, 0.09 * gap) * (0.75 + houseRandom(seed, 30 + k) * 0.4),
            tone: Math.floor(houseRandom(seed, 40 + k) * 6),
            seed: seed + k * 7,
          })
          at += wide + 0.7 + houseRandom(seed, 50 + k) * 2.2
        }
      }
  }
  return out
})()
