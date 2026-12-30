import { BOUNDS, LAYOUT } from '../../world/madinah/layout'
import { GUESTHOUSE } from '../../world/madinah/bab1/places'
import type { City } from '../../world/kota/masuk'
import { numberOf } from '../../world/kota/kota'

/*
 * What a map shows: its picture, the ground it covers, the silhouettes of places worth finding again,
 * and the names on the whole map. Madinah has the approved picture (tools/peta/madinah_peta.py). The
 * six other cities are drawn here, in the same hand, from their own plans, so their maps are always
 * true to the ground and cost nothing to download.
 */
export interface Bounds {
  x0: number
  z0: number
  x1: number
  z1: number
}

/** Dark silhouettes (tools/peta/ikon_peta.py): one strip of square cells, in this order. */
export const CELLS = ['masjid', 'pasar', 'unta', 'rumah', 'kuda', 'ilmu', 'telaga'] as const
export type Icon = (typeof CELLS)[number]
export interface Mark {
  x: number
  z: number
  icon: Icon
  /** A share of the minimap's width. */
  size: number
}
/** Area names: key under world.areas, where, and how the name sits against that point. */
export type Label = readonly [zone: string, x: number, z: number, align: 'start' | 'mid' | 'end']

export interface MapSheet {
  bounds: Bounds
  marks: readonly Mark[]
  labels: readonly Label[]
}

const Z = LAYOUT.zones
export const MADINAH_SHEET: MapSheet = {
  bounds: BOUNDS,
  marks: [
    { x: Z.masjid.x, z: Z.masjid.z, icon: 'masjid', size: 0.27 },
    ...([[60, 300], [-245, 110], [-305, 66], [-307, -28], [-226, -105], [-252, -160], [-250, -192], [-322, -210], [85, -322], [-305, 280]] as const).map(([x, z]) => ({ x, z, icon: 'masjid' as const, size: 0.2 })),
    { x: Z.pasar.x, z: Z.pasar.z, icon: 'pasar', size: 0.19 },
    { x: GUESTHOUSE.x, z: GUESTHOUSE.z, icon: 'rumah', size: 0.17 },
    // The caravan ground: camels to the east of the road, the horses' post and trough to the west.
    { x: Z.karavan.x + 30, z: Z.karavan.z - 6, icon: 'unta', size: 0.18 },
    { x: Z.karavan.x - 30, z: Z.karavan.z + 2, icon: 'kuda', size: 0.19 },
    { x: Z.rumah_ilmu.x, z: Z.rumah_ilmu.z, icon: 'ilmu', size: 0.17 },
    { x: LAYOUT.well[0], z: LAYOUT.well[1], icon: 'telaga', size: 0.16 },
  ],
  labels: [
    // (Left of the board's seal.)
    ['karavan', -28, 150, 'end'],
    ['pasar', 26, 95, 'mid'],
    ['masjid', 0, -66, 'mid'],
    ['rumah_ilmu', -74, -38, 'mid'],
    ['kebun', 58, -94, 'start'],
    ['portal', 0, -374, 'mid'],
    ['quba', 60, 252, 'mid'],
    ['birali', -362, 212, 'start'],
    ['ghamamah', -245, 88, 'mid'],
    ['abubakar', -322, 46, 'start'],
    ['ali', -352, -62, 'start'],
    ['khandaq', -200, -100, 'start'],
    ['salman', -232, -160, 'start'],
    ['fath', -250, -226, 'mid'],
    ['qiblatain', -362, -260, 'start'],
    ['pemanah', 92, -224, 'mid'],
    ['syuhada', 140, -322, 'start'],
    ['baqi', 480, 60, 'mid'],
  ],
}

/** Which silhouette tells of a place; most are told by their name alone. */
const ICON: [RegExp, Icon, number][] = [
  [/Masjid|Umawi|Haram/, 'masjid', 0.25],
  [/Pasar|Gerai|Tembikar/, 'pasar', 0.19],
  [/Persinggahan/, 'kuda', 0.19],
  [/Kafilah|Penginapan/, 'unta', 0.18],
  [/Kelas|Halaqah/, 'ilmu', 0.17],
  [/Rumah|Kampung|Kedai|Penjilid|Meja/, 'rumah', 0.16],
]

export function citySheet({ data }: City): MapSheet {
  const [hx, hz] = data.half
  // Wide enough that a screen of the usual shape is filled, with some open country round the town.
  const z = hz + 22
  const x = Math.max(hx + 26, z * 1.5)
  const places = data.places.filter((p) => !p.id.startsWith('00-Kawasan'))
  return {
    bounds: { x0: -x, z0: -z, x1: x, z1: z },
    marks: places.flatMap((p) => {
      const hit = ICON.find(([m]) => m.test(p.id))
      return hit ? [{ x: p.at[0], z: p.at[1], icon: hit[1], size: hit[2] }] : []
    }),
    labels: places.map((p): Label => {
      // A mosque's name lies in its court, a mountain's on its slope.
      const mosque = data.mosques.find((m) => m.zone.startsWith(p.id.slice(0, 2)))
      // (In the Haram the name lies north of the Kaabah.)
      if (mosque) return [`${data.id}.${numberOf(p.id)}`, mosque.at[0], mosque.at[1] - (data.id === 'makkah' ? mosque.d * 0.3 : (mosque.hall - mosque.lane) / 2), 'mid']
      if (p.id.includes('Jabal')) return [`${data.id}.${numberOf(p.id)}`, p.at[0], p.at[1], 'mid']
      // (The Round City's own ground runs under half the town: its name stands by its gate.)
      const gate = p.markers.visit
      const vast = p.foot[2] - p.foot[0] > hx * 1.2
      const [x0, z0, x1, z1] = vast ? [gate[0], gate[2] - 4, gate[0], gate[2]] : p.foot
      const cx = Math.max(-hx, Math.min(hx, (x0 + x1) / 2))
      // Under the place, or over it at the southern edge.
      const below = Math.min(z1, z - 9) + 2
      return [`${data.id}.${numberOf(p.id)}`, cx, Math.max(z0, -z + 6) > z - 14 ? z0 - 4 : below, cx > x * 0.66 ? 'end' : cx < -x * 0.66 ? 'start' : 'mid']
    }),
  }
}

/* ------------------------------------------------------------------ drawing a city */

/** Picture pixels per metre. */
const PPM = 6

/** The same numbers at every visit. */
function dice(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

const HOUSE = ['#c79c68', '#cfa673', '#bf935f', '#d4ae7c']

export function drawCity(city: City): HTMLCanvasElement {
  const { data, land } = city
  const { x0, z0, x1, z1 } = citySheet(city).bounds
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((x1 - x0) * PPM)
  canvas.height = Math.round((z1 - z0) * PPM)
  const ctx = canvas.getContext('2d')!
  const r = dice(data.id.length * 7919 + data.boxes.length)

  /* The land itself: sand, green by the water, rock with its slopes lit from the north-west, water. */
  const CELL = 1.5
  const w = Math.ceil((x1 - x0) / CELL)
  const h = Math.ceil((z1 - z0) / CELL)
  const small = document.createElement('canvas')
  small.width = w
  small.height = h
  const s = small.getContext('2d')!
  const out = s.createImageData(w, h)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = x0 + (i + 0.5) * CELL
      const z = z0 + (j + 0.5) * CELL
      const at = land.at(x, z)
      const slope = Math.max(-0.5, Math.min(0.5, (at - land.at(x - 2, z - 2)) / 2.8))
      const rock = Math.max(0, Math.min(1, (at - 2.5) / 5))
      const g = land.green(x, z) * 0.62
      const stain = 1 + 0.045 * Math.sin(x * 0.11 + 2 * Math.sin(z * 0.07)) + 0.035 * Math.sin(z * 0.23 + x * 0.05)
      const light = stain * (1 + slope * 0.6 * rock)
      const mix = (sand: number, meadow: number, stone: number) => {
        const c = sand + (meadow - sand) * g
        return (c + (stone - c) * rock) * light
      }
      const k = (j * w + i) * 4
      out.data[k] = mix(227, 186, 168)
      out.data[k + 1] = mix(203, 188, 133)
      out.data[k + 2] = mix(157, 118, 94)
      out.data[k + 3] = 255
    }
  s.putImageData(out, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(small, 0, 0, canvas.width, canvas.height)

  ctx.setTransform(PPM, 0, 0, PPM, -x0 * PPM, -z0 * PPM)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  /* Water, its bank inked. */
  const wet = document.createElement('canvas')
  wet.width = Math.ceil((x1 - x0) * 2)
  wet.height = Math.ceil((z1 - z0) * 2)
  const wc = wet.getContext('2d')!
  const wo = wc.createImageData(wet.width, wet.height)
  let any = false
  for (let j = 0; j < wet.height; j++)
    for (let i = 0; i < wet.width; i++) {
      const d = land.toWater(x0 + (i + 0.5) / 2, z0 + (j + 0.5) / 2)
      if (d > 1.1) continue
      any = true
      const k = (j * wet.width + i) * 4
      const bank = d > -0.1
      const wave = Math.sin((z0 + j / 2) * 0.55 + Math.sin((x0 + i / 2) * 0.09) * 2) > 0.93 ? 14 : 0
      const c = bank ? [122, 90, 56] : [104 + wave, 146 + wave, 146 + wave]
      wo.data.set([c[0], c[1], c[2], bank ? 235 : 255], k)
    }
  if (any) {
    wc.putImageData(wo, 0, 0)
    ctx.drawImage(wet, x0, z0, x1 - x0, z1 - z0)
  }

  /* Streets, pale with an inked edge. */
  for (const [ink, extra] of [['#7a5a38', 0.9], ['#f1dfb8', 0]] as const) {
    ctx.strokeStyle = ink
    ctx.globalAlpha = extra ? 0.75 : 1
    for (const road of city.roads) {
      ctx.lineWidth = road.width * 0.72 + extra
      ctx.beginPath()
      road.pts.forEach(([x, z], i) => (i ? ctx.lineTo(x, z) : ctx.moveTo(x, z)))
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1

  const shadow = (on: boolean) => {
    ctx.shadowColor = on ? 'rgb(90 58 30 / 0.5)' : 'transparent'
    ctx.shadowBlur = on ? 4 : 0
    ctx.shadowOffsetX = on ? 3 : 0
    ctx.shadowOffsetY = on ? 4 : 0
  }
  const block = (x: number, z: number, wide: number, deep: number, turn: number, fill: string, ink = '#5e4126', line = 0.42) => {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-turn)
    ctx.fillStyle = fill
    ctx.fillRect(-wide / 2, -deep / 2, wide, deep)
    ctx.restore()
    ctx.save()
    shadow(false)
    ctx.translate(x, z)
    ctx.rotate(-turn)
    ctx.strokeStyle = ink
    ctx.lineWidth = line
    ctx.strokeRect(-wide / 2, -deep / 2, wide, deep)
    ctx.restore()
  }

  /* Bridges and jetties. */
  for (const b of data.boxes) if (b[0] === 1 && b[9] === 'dock') block(b[1], b[3], b[4], b[6], b[7], '#a9784c', '#5e4126', 0.3)

  /* Town walls and their towers (those of houses and mosques lie under their roofs, drawn next). */
  shadow(true)
  for (const tag of ['wall', 'tower'])
    for (const b of data.boxes) if (b[0] === 0 && b[9] === tag && b[5] > 5) block(b[1], b[3], b[4], b[6], b[7], tag === 'wall' ? '#b98d5b' : '#cda06a', '#5e4126', 0.5)

  /* Houses and rooms: flat roofs with a pale square, as on Madinah's map. */
  for (const [x, z, wide, deep, , turn] of data.houses) {
    shadow(true)
    block(x, z, wide, deep, turn, HOUSE[Math.floor(r() * HOUSE.length)])
    shadow(false)
    if (r() < 0.6) block(x, z, wide * 0.4, deep * 0.4, turn, 'rgb(225 197 149 / 0.85)', 'rgb(0 0 0 / 0)')
  }
  for (const q of data.rooms) {
    shadow(true)
    block(q.at[0], q.at[1], q.w, q.d, q.turn, '#d9b98a', '#6b4a26', 0.6)
    shadow(false)
    block(q.at[0], q.at[1], q.w - 2.4, q.d - 2.4, q.turn, '#ecdcb8', 'rgb(0 0 0 / 0)')
  }

  /* Mosques: a light court, the hall and arcades with their columns. */
  for (const m of data.mosques) {
    const [x, z] = m.at
    shadow(true)
    block(x, z, m.w, m.d, 0, '#e3d2ae', '#6b4a26', 0.9)
    shadow(false)
    ctx.fillStyle = '#8a6a45'
    for (let u = -m.w / 2 + 2; u <= m.w / 2 - 2; u += 3)
      for (let v = -m.d / 2 + 2; v <= m.d / 2 - 2; v += 3) {
        ctx.beginPath()
        ctx.arc(x + u, z + v, 0.42, 0, 7)
        ctx.fill()
      }
    const court = { x0: x - m.w / 2 + m.lane, x1: x + m.w / 2 - m.lane, z0: z - m.d / 2 + m.lane, z1: z + m.d / 2 - m.hall }
    block((court.x0 + court.x1) / 2, (court.z0 + court.z1) / 2, court.x1 - court.x0, court.z1 - court.z0, 0, '#f7eedb', '#8a6a45', 0.4)
  }

  /* The Kaabah in the middle of its court. */
  for (const b of data.boxes) if (b[9] === 'Kaaba') block(b[1], b[3], b[4], b[6], b[7], '#26221f', '#c39a45', 0.7)

  /* Tents and awnings, striped. */
  for (const a of data.awnings) {
    ctx.save()
    ctx.translate(a.at[0], a.at[1])
    ctx.rotate(-a.turn)
    shadow(true)
    ctx.fillStyle = a.tent ? '#4a382c' : '#a8452c'
    ctx.fillRect(-a.w / 2, -a.d / 2, a.w, a.d)
    shadow(false)
    ctx.fillStyle = '#e8d6b0'
    for (let k = 0; k < 3; k++) ctx.fillRect(-a.w / 2 + ((k * 2 + 1) * a.w) / 7, -a.d / 2, a.w / 7, a.d)
    ctx.strokeStyle = '#3d2a1b'
    ctx.lineWidth = 0.3
    ctx.strokeRect(-a.w / 2, -a.d / 2, a.w, a.d)
    ctx.restore()
  }

  /* Trees: palms as stars of leaves, olives as round crowns. */
  for (const [x, z, k, olive] of data.trees) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(r() * 6)
    shadow(true)
    if (olive) {
      ctx.fillStyle = '#7d8a58'
      ctx.beginPath()
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.283
        ctx.lineTo(Math.cos(a) * (i % 2 ? 1.5 : 1.9) * k, Math.sin(a) * (i % 2 ? 1.5 : 1.9) * k)
      }
      ctx.closePath()
      ctx.fill()
    } else {
      ctx.strokeStyle = '#5a6b32'
      ctx.lineWidth = 0.62
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(Math.cos(a) * 1.4 * k, Math.sin(a) * 1.4 * k, Math.cos(a + 0.24) * 2.5 * k, Math.sin(a + 0.24) * 2.5 * k)
      }
      ctx.stroke()
    }
    shadow(false)
    ctx.fillStyle = '#5b3d20'
    ctx.beginPath()
    ctx.arc(0, 0, 0.4, 0, 7)
    ctx.fill()
    ctx.restore()
  }

  /* Boats. */
  for (const [x, z, turn, k] of data.boats) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-turn)
    ctx.fillStyle = '#8a5a34'
    ctx.strokeStyle = '#4a2f18'
    ctx.lineWidth = 0.3
    ctx.beginPath()
    ctx.moveTo(-3.6 * k, 0)
    ctx.quadraticCurveTo(0, -1.7 * k, 3.6 * k, 0)
    ctx.quadraticCurveTo(0, 1.7 * k, -3.6 * k, 0)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  return canvas
}
