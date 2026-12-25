import type { PlaceId } from '../../world/kota/kota'
import { JOURNEY } from '../../world/misi/keadaan'

/*
 * The lands between the seven cities, drawn as an old map: sea, gulf and rivers, bare hills and palms.
 * Coasts and rivers are simplified by hand from longitude and latitude; there are no borders and no
 * measured roads on it. The same drawing hangs on the travel board in every city.
 */
type LonLat = [number, number]

export const WIDE = 1500
export const TALL = 1000
/** Longitudes and latitudes of the sheet's edges. */
const [WEST, EAST, NORTH, SOUTH] = [27.4, 53.6, 38.1, 19.1]
const px = ([lon, lat]: LonLat): [number, number] => [((lon - WEST) / (EAST - WEST)) * WIDE, ((NORTH - lat) / (NORTH - SOUTH)) * TALL]

/** Where each city lies. */
export const CITY_AT: Record<PlaceId, LonLat> = {
  madinah: [39.6, 24.5],
  kufah: [44.4, 32.0],
  makkah: [39.8, 21.4],
  basrah: [47.8, 30.4],
  damsyik: [36.3, 33.5],
  fustat: [31.2, 30.0],
  baghdad: [44.4, 33.3],
}
/** In percent of the sheet, for the buttons laid over it (Kufah and Baghdad drawn a little apart). */
const NUDGE: Partial<Record<PlaceId, [number, number]>> = { kufah: [-1.4, 3.6], baghdad: [0.6, -2.6] }
export const cityOnMap = (id: PlaceId): [number, number] => {
  const [x, y] = px(CITY_AT[id])
  const [dx, dy] = NUDGE[id] ?? [0, 0]
  return [(x / WIDE) * 100 + dx, (y / TALL) * 100 + dy]
}

const MEDITERRANEAN: LonLat[] = [[27, 31.1], [29, 30.9], [29.9, 31.2], [30.9, 31.6], [31.9, 31.5], [32.3, 31.2], [33.2, 31.1], [34.2, 31.3], [34.75, 32.05], [35, 32.8], [35.2, 33.1], [35.5, 33.9], [35.95, 34.6], [35.75, 35.5], [36, 36], [36.15, 36.6], [35.6, 36.55], [34.6, 36.75], [33.7, 36.15], [32.6, 36.05], [31.5, 36.65], [30.6, 36.85], [30.4, 36.3], [29.3, 36.25], [28.2, 36.75], [27, 37]]
const CYPRUS: LonLat[] = [[32.3, 35.05], [33, 35.35], [34.5, 35.65], [33.95, 35], [33, 34.6], [32.45, 34.75]]
const RED_SEA: LonLat[] = [[32.5, 29.95], [32.65, 29.3], [33.2, 28.4], [33.85, 27.2], [34.3, 26.1], [35.1, 24.6], [35.6, 23.9], [35.55, 22.9], [36.9, 22], [37.2, 21], [37.3, 18.5], [41.2, 18.5], [40.2, 20.1], [39.15, 21.4], [38.9, 22.3], [38.4, 23.4], [37.3, 24.4], [36.5, 25.8], [35.5, 27.4], [34.7, 28], [34.95, 29.5], [34.75, 29.3], [34.4, 28.1], [34.2, 27.75], [33.5, 28.4], [32.85, 29.4]]
const GULF: LonLat[] = [[48.1, 30.05], [47.9, 29.4], [48.4, 28.4], [49.5, 27.3], [50.15, 26.6], [50.1, 25.8], [50.7, 24.8], [50.9, 25.6], [51.2, 26.1], [51.6, 25.5], [51.5, 24.6], [52.6, 24.1], [54, 24.1], [54, 26.6], [52.8, 27.3], [51.5, 27.9], [50.9, 28.9], [50.2, 30], [49.1, 30.3], [48.6, 30.1]]
const NILE: LonLat[][] = [
  [[30.4, 18.8], [31, 21.4], [31.7, 22.4], [32.9, 24.1], [32.7, 25.5], [32.75, 26.1], [31.75, 26.55], [31, 27.6], [30.8, 28.6], [31.15, 29.4], [31.2, 30.1]],
  [[31.2, 30.1], [30.85, 30.8], [30.45, 31.45]],
  [[31.2, 30.1], [31.35, 30.7], [31.75, 31.5]],
]
const TWO_RIVERS: LonLat[][] = [
  [[38.2, 38.5], [38, 36.8], [38.4, 35.9], [39.4, 35.9], [40.3, 35.2], [41, 34.4], [42.5, 34.1], [43.4, 33.3], [44.25, 32.5], [44.5, 31.9], [45.4, 31.2], [46.4, 31], [47.4, 31]],
  [[40.6, 38.4], [42.4, 37.1], [43.15, 36.3], [43.6, 35.3], [43.8, 34.4], [44.45, 33.3], [45.1, 32.7], [46.2, 32.4], [47.1, 31.6], [47.4, 31]],
  [[47.4, 31], [47.9, 30.5], [48.35, 30.05]],
]
/** Ranges of hills: from, to, how many. */
const HILLS: [LonLat, LonLat, number][] = [[[38.2, 27.4], [41.6, 19.6], 13], [[36.4, 29.6], [37.6, 27.6], 4], [[33.6, 29.1], [34.3, 28.4], 2], [[36.2, 34.6], [35.9, 31.4], 5], [[33.2, 27.2], [35, 22.4], 6], [[46.6, 36.6], [52.6, 30.2], 12], [[45.4, 26.8], [46.2, 23.6], 4]]
const PALMS: LonLat[] = [[31, 28.2], [31.6, 27.1], [30.2, 30.9], [43.1, 32.6], [46.2, 31.6], [47, 30.2], [49.7, 25.4], [39.2, 25.6], [36.9, 33.2]]
/** Sand seas. */
const DUNES: [LonLat, number, number][] = [[[47.6, 21.6], 4.6, 1.7], [[41.4, 28.3], 2.4, 0.9], [[28.8, 26.4], 1.2, 2.6]]

function dice(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

/** A line drawn by hand: rounded at its corners. */
function curve(ctx: CanvasRenderingContext2D, pts: LonLat[], closed = false) {
  const p = pts.map(px)
  const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  ctx.beginPath()
  if (closed) {
    ctx.moveTo(...mid(p[p.length - 1], p[0]))
    p.forEach((q, i) => ctx.quadraticCurveTo(...q, ...mid(q, p[(i + 1) % p.length])))
    ctx.closePath()
    return
  }
  ctx.moveTo(...p[0])
  for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(...p[i], ...mid(p[i], p[i + 1]))
  ctx.lineTo(...p[p.length - 1])
}

const INK = '#6b4526'

/** The road from city to city, as it is walked: dashes that bend a little, and a red seal at each city. */
export function drawRoad(ctx: CanvasRenderingContext2D) {
  const at = JOURNEY.map((c) => cityOnMap(c).map((v, i) => (v / 100) * (i ? TALL : WIDE)) as [number, number])
  ctx.lineCap = 'round'
  for (let i = 1; i < at.length; i++) {
    const [a, b] = [at[i - 1], at[i]]
    ctx.beginPath()
    ctx.moveTo(...a)
    ctx.quadraticCurveTo(...bend(JOURNEY[i], a, b), ...b)
    ctx.setLineDash([15, 12])
    ctx.strokeStyle = 'rgb(132 52 32 / 0.8)'
    ctx.lineWidth = 4.5
    ctx.stroke()
  }
  ctx.setLineDash([])
  for (const [x, y] of at) {
    ctx.beginPath()
    ctx.arc(x, y, 15, 0, Math.PI * 2)
    ctx.fillStyle = '#9c3a24'
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = '#f0dcae'
    ctx.stroke()
  }
}
/** How far each stage bends to one side, so that no two run together. */
const BEND: Partial<Record<PlaceId, number>> = { kufah: 0.16, makkah: 0.12, basrah: 0.2, damsyik: 0.34, fustat: 0.1, baghdad: -0.16 }
/** The point the road to a city bends towards, coming from the city before it. */
export const bend = (to: PlaceId, a: [number, number], b: [number, number]): [number, number] => {
  const k = BEND[to] ?? 0
  return [(a[0] + b[0]) / 2 + (b[1] - a[1]) * k, (a[1] + b[1]) / 2 - (b[0] - a[0]) * k]
}

/** The whole sheet, 1500 x 1000. */
export function drawLands(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDE
  canvas.height = TALL
  const ctx = canvas.getContext('2d')!
  const r = dice(48271)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  /* Old paper: warm, stained, a little darker towards the hills. */
  ctx.fillStyle = '#e8d2a3'
  ctx.fillRect(0, 0, WIDE, TALL)
  for (let i = 0; i < 90; i++) {
    const [x, y, w] = [r() * WIDE, r() * TALL, 60 + r() * 190]
    const g = ctx.createRadialGradient(x, y, 0, x, y, w)
    g.addColorStop(0, r() < 0.5 ? 'rgb(196 158 100 / 0.13)' : 'rgb(255 240 204 / 0.15)')
    g.addColorStop(1, 'rgb(0 0 0 / 0)')
    ctx.fillStyle = g
    ctx.fillRect(x - w, y - w, w * 2, w * 2)
  }
  /* Land made green by the rivers. */
  for (const [line, wide] of [[NILE[0], 30], [NILE[1], 40], [NILE[2], 40], [TWO_RIVERS[0], 34], [TWO_RIVERS[1], 34], [TWO_RIVERS[2], 44]] as const) {
    ctx.strokeStyle = 'rgb(134 146 78 / 0.16)'
    for (const k of [1, 0.66, 0.36]) {
      curve(ctx, line)
      ctx.lineWidth = wide * k * 1.7
      ctx.stroke()
    }
  }

  /* Sea: ripples of ink along the coast, as engravers drew them. */
  for (const sea of [MEDITERRANEAN, RED_SEA, GULF]) {
    curve(ctx, sea, true)
    ctx.save()
    ctx.clip()
    ctx.fillStyle = '#8fb0a8'
    ctx.fillRect(0, 0, WIDE, TALL)
    for (const [w, a] of [[74, 0.1], [50, 0.14], [30, 0.2], [14, 0.3]] as const) {
      ctx.lineWidth = w
      ctx.strokeStyle = `rgb(206 220 200 / ${a})`
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgb(74 104 104 / 0.34)'
    ctx.lineWidth = 1.5
    for (let i = 0; i < 520; i++) {
      const [x, y] = [r() * WIDE, r() * TALL]
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 6, y - 5, x + 12, y)
      ctx.quadraticCurveTo(x + 18, y - 5, x + 24, y)
      ctx.stroke()
    }
    ctx.restore()
    curve(ctx, sea, true)
    ctx.strokeStyle = INK
    ctx.lineWidth = 3.4
    ctx.stroke()
  }
  curve(ctx, CYPRUS, true)
  ctx.fillStyle = '#e3cc9b'
  ctx.fill()
  ctx.stroke()

  /* Rivers. */
  for (const line of [...NILE, ...TWO_RIVERS]) {
    curve(ctx, line)
    ctx.strokeStyle = INK
    ctx.lineWidth = 7.4
    ctx.stroke()
  }
  for (const line of [...NILE, ...TWO_RIVERS]) {
    curve(ctx, line)
    ctx.strokeStyle = '#8fb0a8'
    ctx.lineWidth = 4
    ctx.stroke()
  }

  /* Dunes: rows of crests. */
  ctx.strokeStyle = 'rgb(150 108 62 / 0.55)'
  ctx.lineWidth = 2
  for (const [at, w, h] of DUNES)
    for (let i = 0; i < w * h * 11; i++) {
      const [x, y] = px([at[0] + (r() - 0.5) * w * 2, at[1] + (r() - 0.5) * h * 2])
      const l = 17 + r() * 14
      ctx.beginPath()
      ctx.moveTo(x - l, y + 5)
      ctx.quadraticCurveTo(x - l * 0.2, y - 9, x + l * 0.2, y)
      ctx.quadraticCurveTo(x + l * 0.6, y + 3, x + l, y + 5)
      ctx.stroke()
    }

  /* Hills: each a peak with its shaded side hatched. */
  const peaks: [number, number, number][] = []
  for (const [a, b, n] of HILLS)
    for (let i = 0; i < n * 2; i++) {
      const t = (i + r() * 0.6) / (n * 2)
      const [x, y] = px([a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 1.1, a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 0.5])
      peaks.push([x, y, 17 + r() * 17])
    }
  peaks.sort((a, b) => a[1] - b[1])
  for (const [x, y, h] of peaks) {
    const w = h * (0.95 + r() * 0.3)
    const lean = (r() - 0.5) * h * 0.3
    ctx.beginPath()
    ctx.moveTo(x - w, y)
    ctx.quadraticCurveTo(x - w * 0.4, y - h * 0.55, x + lean, y - h)
    ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.5, x + w, y)
    ctx.closePath()
    ctx.fillStyle = '#dbc08c'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x + lean, y - h)
    ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.5, x + w, y)
    ctx.lineTo(x + w * 0.16, y)
    ctx.closePath()
    ctx.fillStyle = 'rgb(128 88 50 / 0.42)'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(x - w, y)
    ctx.quadraticCurveTo(x - w * 0.4, y - h * 0.55, x + lean, y - h)
    ctx.quadraticCurveTo(x + w * 0.5, y - h * 0.5, x + w, y)
    ctx.strokeStyle = INK
    ctx.lineWidth = 2.2
    ctx.stroke()
  }

  /* Palms. */
  for (const at of PALMS)
    for (let i = 0; i < 3; i++) {
      const [cx, cy] = px(at)
      const [x, y, h] = [cx + (i - 1) * 17 + r() * 6, cy + r() * 14, 22 + r() * 6]
      ctx.strokeStyle = '#7a5530'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + 2, y - h * 0.5, x, y - h)
      ctx.stroke()
      ctx.strokeStyle = '#66753a'
      ctx.lineWidth = 2.8
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (0.02 + k * 0.16)
        ctx.beginPath()
        ctx.moveTo(x, y - h)
        ctx.quadraticCurveTo(x + Math.cos(a) * 9, y - h - Math.sin(a) * 9 - 3, x + Math.cos(a) * 15, y - h - Math.sin(a) * 9 + 6)
        ctx.stroke()
      }
    }

  /* The edge: browned, with a double line. */
  const g = ctx.createRadialGradient(WIDE / 2, TALL / 2, TALL * 0.45, WIDE / 2, TALL / 2, WIDE * 0.64)
  g.addColorStop(0, 'rgb(92 58 28 / 0)')
  g.addColorStop(1, 'rgb(92 58 28 / 0.42)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, WIDE, TALL)
  ctx.strokeStyle = '#7a4f2a'
  ctx.lineWidth = 5
  ctx.strokeRect(14, 14, WIDE - 28, TALL - 28)
  ctx.lineWidth = 1.6
  ctx.strokeRect(24, 24, WIDE - 48, TALL - 48)
  return canvas
}
