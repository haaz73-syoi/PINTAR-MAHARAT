import * as THREE from 'three'
import type { KotaData, KotaId } from './kota'

/*
 * The ways of a city. In the pack they are straight strips; here they are trodden earth that wavers a
 * little and wears out at its ends, and from the edge of the town the caravan ways run on into the
 * country, over the dunes and out between the mountains.
 */
export interface Road {
  pts: [number, number][]
  width: number
  /** Whether each end wears out in the open (or meets something and is simply cut). */
  fades: [boolean, boolean]
}

/** The caravan ways out of each town (the first point lies on one of its streets). */
const OUT: Record<KotaId, [number, number][][]> = {
  kufah: [
    [[-96, 62], [-128, 66], [-176, 58], [-240, 74], [-330, 70]],
    [[-55, -58], [-56, -84], [-46, -122], [-58, -178], [-40, -250], [-66, -330]],
    [[39, 56], [38, 86], [26, 128], [34, 190], [12, 262], [20, 340]],
  ],
  makkah: [
    [[52, -33], [58, -56], [76, -86], [108, -124], [140, -158], [196, -224]],
    [[-61, 40], [-62, 60], [-78, 90], [-108, 122], [-138, 160], [-198, 226]],
  ],
  basrah: [
    [[-94, 22], [-126, 27], [-176, 40], [-240, 44], [-330, 62]],
    [[76, -40], [82, -72], [104, -118], [112, -180], [148, -250], [160, -330]],
    [[62, 46], [64, 78], [78, 124], [72, 186], [96, 260], [90, 340]],
  ],
  damsyik: [
    [[-84, -35], [-118, -33], [-172, -26], [-240, -34], [-330, -24]],
    [[72, -13], [108, -14], [160, -22], [230, -18], [330, -30]],
    [[1, 62], [2, 98], [-14, 146], [-4, 210], [-26, 280], [-18, 360]],
  ],
  fustat: [
    [[66, -54], [92, -62], [112, -92], [114, -146], [100, -210], [112, -300]],
    [[62, 55], [88, 64], [106, 96], [104, 150], [116, 214], [100, 300]],
  ],
  baghdad: [
    [[-52, 27], [-86, 30], [-132, 24], [-190, 34], [-260, 26], [-340, 36]],
    [[20, 36], [22, 74], [14, 118], [24, 176], [6, 246], [14, 330]],
  ],
}

export function cityRoads(data: KotaData, toWater: (x: number, z: number) => number): Road[] {
  const roads: Road[] = data.roads.map(([cx, cz, w, d], k) => {
    const along = w > d
    const [half, width] = along ? [w / 2, d] : [d / 2, w]
    const n = Math.max(2, Math.round((half * 2) / 9))
    const pts: [number, number][] = Array.from({ length: n + 1 }, (_, i) => {
      const u = -half + (2 * half * i) / n
      const off = i === 0 || i === n ? 0 : 0.42 * Math.sin(i * 1.9 + k * 2.3) + 0.2 * Math.sin(i * 4.1 + k)
      return along ? [cx + u, cz + off] : [cx + off, cz + u]
    })
    // At a bridge or a jetty the way runs right up to the planks.
    const open = ([x, z]: [number, number]) => toWater(x, z) > 3
    return { pts, width, fades: [open(pts[0]), open(pts[n])] }
  })
  for (const pts of OUT[data.id]) roads.push({ pts, width: 6.5, fades: [false, true] })
  return roads
}

/** Metres from the nearest road's edge (below zero on it). */
export function roadDistance(roads: Road[]) {
  const legs = roads.flatMap(({ pts, width }) => pts.slice(1).map((b, i) => ({ a: pts[i], b, half: width / 2 })))
  return (x: number, z: number) => {
    let best = 999
    for (const { a, b, half } of legs) {
      const dx = b[0] - a[0]
      const dz = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - half)
    }
    return best
  }
}

const ACROSS = 6

/**
 * The drawn road: it lies on the ground wherever that goes, and its ends are round and ragged. Where a
 * building stands over it (`under`) it wears out and sinks away beneath the floor.
 */
export function roadShape(road: Road, ground: (x: number, z: number) => number, under: (x: number, z: number) => boolean) {
  const wide = road.width + 1.4
  const curve = new THREE.SplineCurve(road.pts.map(([x, z]) => new THREE.Vector2(x, z)))
  const length = curve.getLength()
  const n = Math.max(4, Math.ceil(length / 2.4))
  const pts = curve.getSpacedPoints(n)
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const put = (x: number, z: number, across: number, along: number) => {
    const gone = under(x, z)
    pos.push(x, ground(x, z) + (gone ? -0.4 : 0.032), z)
    uv.push(gone ? 0 : across, along)
    return pos.length / 3 - 1
  }
  const face = (a: number, b: number, c: number) => {
    const up = (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2])
    if (up < 0) idx.push(a, c, b)
    else idx.push(a, b, c)
  }
  const dir = new THREE.Vector2()
  let last: number[] = []
  pts.forEach((p, i) => {
    dir.subVectors(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]).normalize()
    const row: number[] = []
    for (let k = 0; k <= ACROSS; k++) {
      const s = k / ACROSS - 0.5
      row.push(put(p.x - dir.y * wide * s, p.y + dir.x * wide * s, (0.5 + s) * wide, (i / n) * length))
    }
    if (i)
      for (let k = 0; k < ACROSS; k++) {
        face(last[k], row[k], last[k + 1])
        face(last[k + 1], row[k], row[k + 1])
      }
    last = row
    const end: 0 | 1 | -1 = i === 0 ? 0 : i === n ? 1 : -1
    if (end < 0 || !road.fades[end as 0 | 1]) return
    // Half a round: from the middle outwards it wears out as it does towards the sides.
    const out = Math.atan2(dir.y, dir.x) + (end ? 0 : Math.PI)
    const SEG = 10
    const rings = [0, 0.33, 0.66, 1].map((r) => Array.from({ length: SEG + 1 }, (_, q) => {
      const a = out - Math.PI / 2 + (Math.PI * q) / SEG
      return put(p.x + (Math.cos(a) * r * wide) / 2, p.y + (Math.sin(a) * r * wide) / 2, (1 - r) * wide * 0.5, (i / n) * length)
    }))
    for (let r = 0; r < 3; r++)
      for (let q = 0; q < SEG; q++) {
        face(rings[r][q], rings[r + 1][q], rings[r][q + 1])
        face(rings[r][q + 1], rings[r + 1][q], rings[r + 1][q + 1])
      }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('width', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3).fill(wide), 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
