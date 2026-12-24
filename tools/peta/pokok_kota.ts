/*
 * Tempat pokok kurma di celah rumah kota: jauh dari pintu, jalan, laluan orang ramai, tiang tambat,
 * lampu, kemah dan haiwan. Hasilnya src/world/madinah/pokok-kota.json (disatukan dalam layout.ts).
 * Kosongkan dahulu senarai dalam fail JSON itu ([]), kemudian:
 *   npx esbuild tools/peta/pokok_kota.ts --bundle --platform=node --format=cjs --resolve-extensions=.ts,.js,.json,.tsx --outfile=/tmp/pokok.cjs && node /tmp/pokok.cjs > src/world/madinah/pokok-kota.json
 */
import { HOUSES, LAYOUT, SOLIDS, houseBox, houseRandom, houseToWorld, insideMosque } from '../../src/world/madinah/layout'
import { HERD, POSTS, forbidden } from '../../src/world/madinah/mounts'
import '../../src/world/madinah/tambat'
import { OLD_LAMPS } from '../../src/world/madinah/pelita'
import { BAB1_SOLIDS } from '../../src/world/madinah/bab1/places'
import { CHATS, MARKET, STREETS } from '../../src/world/madinah/ramai'
import { nearTent } from '../../src/world/madinah/khemah'
import { landmarkAt } from '../../src/world/madinah/aset'
import { SHADES } from '../../src/world/madinah/teduh'

const toLine = (x: number, z: number, pts: [number, number][]) => {
  let best = Infinity
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i]
    const [dx, dz] = [pts[i + 1][0] - ax, pts[i + 1][1] - az]
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}
const roads = [[LAYOUT.road, 11], [LAYOUT.roadEast, 7], ...LAYOUT.roadsOut] as [[number, number][], number][]
const toRoad = (x: number, z: number) => Math.min(...roads.map(([p, w]) => toLine(x, z, p) - w / 2))
const solids = [...SOLIDS, ...BAB1_SOLIDS]
const gap = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ))
const doors = HOUSES.map((p) => houseToWorld(p, p.gateX ?? p.doorX, (p.gateX !== null ? p.D / 2 : p.bz1) + 0.6))
const plots = HOUSES.map((p) => houseBox(p, -p.W / 2, p.W / 2, -p.D / 2, p.D / 2, 1))
const far = (list: { x: number; z: number }[], x: number, z: number, r: number) => list.every((p) => Math.hypot(p.x - x, p.z - z) > r)

const out: [number, number][] = []
const free = (x: number, z: number) =>
  !insideMosque(x, z) &&
  !forbidden(x, z) &&
  !landmarkAt(x, z) &&
  !nearTent(x, z, 7) &&
  toRoad(x, z) > 2.4 &&
  plots.every((b) => gap(b, x, z) > 1.7) &&
  solids.every((b) => gap(b, x, z) > 1.5) &&
  doors.every(([a, b]) => Math.hypot(a - x, b - z) > 4) &&
  far(POSTS, x, z, 4.6) &&
  far(OLD_LAMPS, x, z, 3) &&
  far(HERD.map((a) => a.pos), x, z, 5) &&
  far(CHATS, x, z, 3.5) &&
  far(MARKET, x, z, 3) &&
  SHADES.every((s) => Math.hypot(s.x - x, s.z - z) > 4) &&
  STREETS.every((l) => toLine(x, z, l.map((q) => [q[0], q[1]] as [number, number])) > 2.6)

// By the houses one passes on the main roads, two or three palms together.
const want = HOUSES.map((p) => ({ p, d: toRoad(p.x, p.z) })).filter((q) => q.d < 24).sort((a, b) => houseRandom(a.p.i, 71) - houseRandom(b.p.i, 71))
for (const { p } of want) {
  if (out.length >= 36) break
  const cluster: [number, number][] = []
  for (let k = 0; k < 60 && cluster.length < 1 + Math.floor(houseRandom(p.i, 72) * 3); k++) {
    const a = houseRandom(p.i, 100 + k) * Math.PI * 2
    const r = Math.max(p.W, p.D) / 2 + 1.8 + houseRandom(p.i, 200 + k) * 3
    const [x, z] = cluster.length ? [cluster[0][0] + Math.cos(a) * (2.2 + houseRandom(p.i, 300 + k) * 1.4), cluster[0][1] + Math.sin(a) * (2.2 + houseRandom(p.i, 300 + k) * 1.4)] : [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r]
    if (!free(x, z) || ![...cluster].every(([u, v]) => Math.hypot(u - x, v - z) > 2)) continue
    // Clusters stand well apart from one another.
    if (!cluster.length && out.some(([u, v]) => Math.hypot(u - x, v - z) < 17)) continue
    cluster.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100])
  }
  out.push(...cluster)
}
console.log(JSON.stringify(out))
