import type { Surroundings } from './kini'
import type { KotaData } from './kota'
import type { Land } from './medan'

/** What a city sounds like: read off its plan, so nothing has to be placed by hand. */
export function soundsOf(data: KotaData, land: Land): Surroundings {
  // Stalls of one place make one market.
  const by = new Map<string, [number, number][]>()
  for (const s of data.stalls) by.set(s.zone, [...(by.get(s.zone) ?? []), [s.at[0], s.at[2]]])
  const markets = [...by.values()]
    .filter((l) => l.length > 2)
    .map((l) => {
      const xs = l.map((p) => p[0])
      const zs = l.map((p) => p[1])
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
      return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 }
    })
  const trees = data.trees
  return {
    markets,
    counters: [...by.values()].filter((l) => l.length > 2).flat(),
    water: (x, z) => {
      const d = land.toWater(x, z)
      if (d > 40) return [99, x, z]
      // Down the slope of the distance lies the bank.
      const gx = land.toWater(x + 0.5, z) - land.toWater(x - 0.5, z)
      const gz = land.toWater(x, z + 0.5) - land.toWater(x, z - 0.5)
      const g = Math.hypot(gx, gz) || 1
      const to = Math.max(0, d) + 1
      return [Math.max(0, d), x - (gx / g) * to, z - (gz / g) * to]
    },
    doves: data.mosques.map((m) => m.at),
    hearths: [],
    minded: [],
    grove: (x, z) => {
      let n = 0
      for (const [tx, tz] of trees) {
        const d = Math.hypot(tx - x, tz - z)
        if (d < 26) n += 1 - d / 26
      }
      return Math.min(1, n / 7)
    },
    goats: null,
  }
}
