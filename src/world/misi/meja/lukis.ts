import type { Benda } from '../jenis'
import { TULISAN } from '../tulisan'
import { kotakBentuk, koyakan, type Titik } from './bentuk'

/*
 * Flat things on the mission table, painted here: sheets and slips of paper with names in ink, torn
 * pieces, dashed places, marks, ribbons. Models of these names are not in barang.glb:
 *
 *   helai   a sheet            k: baris, tajuk, tanda, lipat, bingkai, surih, tua, peta, cap, motif,
 *                              emas (gold on leather), debu, basah, kapur (chalk), anyam (a woven mat),
 *                              and a printed sign: sudut:daun, tengah:ombak, atas|bawah|kiri|kanan:tiga (see `cop`);
 *                              datar: quite flat (a board, a page that is held down);
 *                              takuk:atas2 (two notches cut from the upper edge), takuk:sudut1 (a corner cut away)
 *   cebis   a torn piece       k: "1/3" (which of how many; "0/2/3": torn along another line), then as helai
 *   rangka  a dashed place     k: kotak, bulat, bintang, panah, cebis:1/3
 *   alur    a groove cut in the wood
 *   tanda   a printed mark, for lining up
 *   nombor  a brass plate with a number      k: the number
 *   jalur   a strip of ribbon  k: polos, belang, titik
 *
 * Writing other than names is only strokes: there is nothing in it to read.
 */
export const RATA = ['helai', 'cebis', 'rangka', 'alur', 'tanda', 'nombor', 'jalur'] as const
export const isRata = (m: string) => (RATA as readonly string[]).includes(m)

const INK = '#2a190d'
const RED = '#9b3a24'
const GOLD = '#b5842f'

const acak = (benih: number) => {
  let s = Math.floor(benih * 7919) % 2147483647 || 1
  return () => (s = (s * 48271) % 2147483647) / 2147483647
}
const benihOf = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7)

export interface Lukisan {
  canvas: HTMLCanvasElement
  /** Size on the table, metres. */
  w: number
  d: number
  /** Something shows through or round it. */
  lut: boolean
}

type Ctx = CanvasRenderingContext2D

function kanvas(w: number, d: number): [HTMLCanvasElement, Ctx, number] {
  const s = Math.min(3000, 1024 / Math.max(w, d))
  const c = document.createElement('canvas')
  c.width = Math.max(8, Math.round(w * s))
  c.height = Math.max(8, Math.round(d * s))
  const ctx = c.getContext('2d')!
  return [c, ctx, s]
}

/** Paper: warm, a little uneven, darker towards its edges. */
function kertas(ctx: Ctx, W: number, H: number, warna: string, tua: boolean, benih: number) {
  const r = acak(benih)
  ctx.fillStyle = warna
  ctx.fillRect(0, 0, W, H)
  for (let i = 0; i < 26; i++) {
    const [x, y, q] = [r() * W, r() * H, (0.08 + r() * 0.3) * Math.max(W, H)]
    const g = ctx.createRadialGradient(x, y, 0, x, y, q)
    const gelap = i % 2
    g.addColorStop(0, gelap ? `rgb(150 108 56 / ${tua ? 0.14 : 0.07})` : 'rgb(255 246 222 / 0.16)')
    g.addColorStop(1, 'rgb(150 108 56 / 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  ctx.lineWidth = 1
  for (let i = 0; i < 190; i++) {
    const [x, y, a, l] = [r() * W, r() * H, r() * 6.3, 5 + r() * 16]
    ctx.strokeStyle = i % 3 ? 'rgb(120 82 40 / 0.10)' : 'rgb(255 250 232 / 0.22)'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.5) * l * 1.6, y + Math.sin(a + 0.5) * l * 1.6)
    ctx.stroke()
  }
  const m = Math.min(W, H)
  const tepi = ctx.createRadialGradient(W / 2, H / 2, m * 0.25, W / 2, H / 2, Math.hypot(W, H) * 0.56)
  tepi.addColorStop(0, 'rgb(120 78 34 / 0)')
  tepi.addColorStop(1, `rgb(120 78 34 / ${tua ? 0.42 : 0.2})`)
  ctx.fillStyle = tepi
  ctx.fillRect(0, 0, W, H)
}

/** Lines of a hand from far off: strokes and dots, no letters. */
function baris(ctx: Ctx, x0: number, x1: number, y0: number, y1: number, tinggi: number, benih: number, warna = 'rgb(62 40 22 / 0.72)') {
  const r = acak(benih)
  ctx.strokeStyle = warna
  ctx.fillStyle = warna
  ctx.lineCap = 'round'
  for (let y = y0; y <= y1; y += tinggi) {
    let x = x1
    const akhir = x0 + (y + tinggi > y1 ? (x1 - x0) * 0.4 : r() * (x1 - x0) * 0.07)
    while (x > akhir) {
      const l = tinggi * (0.5 + r() * 1.5)
      ctx.lineWidth = tinggi * 0.11
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.bezierCurveTo(x - l * 0.3, y + tinggi * (0.12 + r() * 0.12), x - l * 0.7, y - tinggi * r() * 0.2, Math.max(akhir, x - l), y + tinggi * 0.03)
      ctx.stroke()
      if (r() > 0.45) {
        ctx.beginPath()
        ctx.moveTo(x - l * 0.2, y)
        ctx.lineTo(x - l * 0.2 + tinggi * 0.03, y - tinggi * (0.3 + r() * 0.2))
        ctx.stroke()
      }
      for (let k = 0; k < r() * 2.4; k++) {
        ctx.beginPath()
        ctx.arc(x - l * r(), y + tinggi * (r() > 0.5 ? 0.27 : -0.3), tinggi * 0.055, 0, 7)
        ctx.fill()
      }
      x -= l + tinggi * (0.12 + r() * 0.25)
    }
  }
}

/** Names, in the scribe's hand (Amiri), as large as the paper allows. */
function nama(ctx: Ctx, kunci: string, x: number, y: number, lebar: number, tinggi: number, warna = INK) {
  const barisan = kunci.split('|').map((k) => TULISAN[k] ?? k)
  ctx.save()
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = warna
  let saiz = (tinggi / barisan.length) * 0.6
  for (let i = 0; i < 12; i++) {
    ctx.font = `700 ${saiz}px Amiri, serif`
    if (Math.max(...barisan.map((s) => ctx.measureText(s).width)) <= lebar) break
    saiz *= 0.9
  }
  barisan.forEach((s, i) => ctx.fillText(s, x, y + (i - (barisan.length - 1) / 2) * saiz * 1.62 + saiz * 0.06))
  ctx.restore()
}

/** A mark to line things up by: a ring with a cross. */
function tandaDaftar(ctx: Ctx, x: number, y: number, r: number, warna = RED) {
  ctx.strokeStyle = warna
  ctx.lineWidth = r * 0.16
  ctx.beginPath()
  ctx.arc(x, y, r * 0.62, 0, 7)
  ctx.moveTo(x - r, y)
  ctx.lineTo(x + r, y)
  ctx.moveTo(x, y - r)
  ctx.lineTo(x, y + r)
  ctx.stroke()
}

export function khatam(ctx: Ctx, x: number, y: number, r: number, k = 0.7654, n = 8) {
  ctx.beginPath()
  for (let i = 0; i < n * 2; i++) {
    const q = i % 2 ? r * k : r
    const a = (i * Math.PI) / n - Math.PI / 2
    ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a))
  }
  ctx.closePath()
}

const PANAH: Titik[] = [[-1, -0.2], [0.24, -0.2], [0.24, -0.5], [1, 0], [0.24, 0.5], [0.24, 0.2], [-1, 0.2]]
/** A sign by its shape alone, never only by its colour. */
function cop(ctx: Ctx, jenis: string, x: number, y: number, r: number, warna: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = ctx.strokeStyle = warna
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = r * 0.2
  ctx.beginPath()
  if (jenis === 'bulat') ctx.arc(0, 0, r * 0.86, 0, 7)
  else if (jenis === 'petak') ctx.roundRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56, r * 0.12)
  else if (jenis === 'tiga') for (const a of [-90, 30, 150]) ctx.lineTo(r * Math.cos((a * Math.PI) / 180), r * 0.16 + r * Math.sin((a * Math.PI) / 180))
  else if (jenis === 'panah') for (const [a, b] of PANAH) ctx.lineTo(a * r, b * r)
  else if (jenis === 'daun') {
    ctx.moveTo(-r, r * 0.5)
    ctx.quadraticCurveTo(-r * 0.7, -r * 0.85, r, -r * 0.6)
    ctx.quadraticCurveTo(r * 0.6, r * 0.95, -r, r * 0.5)
  } else if (jenis === 'ombak') {
    for (const h of [-0.5, 0, 0.5]) {
      ctx.moveTo(-r, h * r)
      for (let i = 0; i < 2; i++) ctx.bezierCurveTo((i - 1 + 0.3) * r, (h - 0.42) * r, (i - 1 + 0.6) * r, (h + 0.42) * r, i * r, h * r)
    }
    ctx.stroke()
    ctx.restore()
    return
  } else khatam(ctx, 0, 0, r)
  ctx.closePath()
  ctx.fill()
  if (jenis === 'daun') {
    ctx.strokeStyle = 'rgb(255 244 214 / 0.75)'
    ctx.lineWidth = r * 0.09
    ctx.beginPath()
    ctx.moveTo(-r * 0.8, r * 0.38)
    ctx.quadraticCurveTo(0, -r * 0.1, r * 0.8, -r * 0.46)
    ctx.stroke()
  }
  ctx.restore()
}

/** What is written or printed on a sheet. */
function isiHelai(ctx: Ctx, W: number, H: number, b: Benda, pola: string[]) {
  const m = Math.min(W, H)
  const benih = benihOf(b.id + b.m)
  const ada = (k: string) => pola.includes(k)
  if (ada('bingkai')) {
    ctx.strokeStyle = GOLD
    ctx.lineWidth = m * 0.022
    ctx.strokeRect(m * 0.05, m * 0.05, W - m * 0.1, H - m * 0.1)
    ctx.strokeStyle = RED
    ctx.lineWidth = m * 0.007
    ctx.strokeRect(m * 0.082, m * 0.082, W - m * 0.164, H - m * 0.164)
  }
  if (ada('peta')) peta(ctx, W, H, benih)
  if (ada('anyam')) {
    // A palm mat: strips over and under, with a red band near each end.
    const s = m * 0.055
    for (let y = 0; y < H / s; y++)
      for (let x = 0; x < W / s; x++) {
        const merah = [2, 3].includes(x) || [2, 3].includes(Math.floor(W / s) - x)
        ctx.fillStyle = (x + y) % 2 ? (merah ? 'rgb(140 46 28 / 0.75)' : 'rgb(96 62 24 / 0.32)') : 'rgb(255 236 190 / 0.2)'
        ctx.fillRect(x * s + 1, y * s + 1, s - 2, s - 2)
      }
  }
  // Printed signs along the border keep the lines of writing off them.
  const cetak = (q: string) => pola.some((k) => k.startsWith(`${q}:`))
  const [x0, x1] = cetak('kiri') || cetak('kanan') ? [0.25, 0.75] : [0.13, 0.87]
  const atas = b.t ? 0.52 : cetak('atas') ? 0.34 : ada('tajuk') ? 0.27 : 0.13
  if (ada('tajuk') && !b.t) {
    ctx.fillStyle = RED
    for (const [y, l] of [[0.125, 0.42], [0.175, 0.3]]) {
      ctx.beginPath()
      ctx.roundRect(W / 2 - (W * l) / 2, H * y, W * l, H * 0.02, H * 0.01)
      ctx.fill()
    }
  }
  if (ada('baris')) baris(ctx, W * x0, W * x1, H * (b.t ? 0.6 : atas), H * 0.88, Math.max(9, H * (W > H ? 0.085 : 0.055)), benih)
  if (ada('kapur')) for (const [x0, x1, y0, y1] of [[0.12, 0.6, 0.24, 0.5], [0.45, 0.9, 0.62, 0.84]]) baris(ctx, W * x0, W * x1, H * y0, H * y1, H * 0.13, benih + y0 * 90, 'rgb(236 234 224 / 0.78)')
  if (b.t) nama(ctx, b.t, W / 2, ada('baris') ? H * 0.31 : H / 2, W * 0.82, ada('baris') ? H * 0.46 : H * 0.94, ada('emas') ? '#e9c275' : INK)
  const warna = ada('emas') ? '#dcae58' : RED
  for (const q of pola) {
    const [di, jenis] = q.split(':')
    if (di === 'sudut') for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cop(ctx, jenis, x ? W - m * 0.16 : m * 0.16, y ? H - m * 0.16 : m * 0.16, m * 0.085, warna)
    else if (di === 'tengah') cop(ctx, jenis, W / 2, H / 2, m * 0.25, warna)
    else if (di === 'bawah') cop(ctx, jenis, W / 2, H - m * 0.2, m * 0.12, warna)
    else if (di === 'atas') cop(ctx, jenis, W / 2, m * 0.19, m * 0.1, warna)
    else if (di === 'kiri') cop(ctx, jenis, m * 0.19, H / 2, m * 0.1, warna)
    else if (di === 'kanan') cop(ctx, jenis, W - m * 0.19, H / 2, m * 0.1, warna)
  }
  if (ada('debu') || ada('basah')) {
    const r = acak(benih + 3)
    for (let i = 0; i < (ada('debu') ? 60 : 9); i++) {
      const [x, y, q] = [r() * W, r() * H, m * (ada('debu') ? 0.1 + r() * 0.45 : 0.1 + r() * 0.2)]
      const g = ctx.createRadialGradient(x, y, ada('debu') ? 0 : q * 0.75, x, y, q)
      g.addColorStop(0, ada('debu') ? 'rgb(214 196 160 / 0.34)' : 'rgb(70 62 52 / 0.34)')
      g.addColorStop(1, 'rgb(120 100 74 / 0)')
      ctx.fillStyle = g
      ctx.fillRect(x - q, y - q, q * 2, q * 2)
    }
  }
  if (ada('tanda')) for (const [x, y] of [[0.09, 0.12], [0.91, 0.88]]) tandaDaftar(ctx, W * x, H * y, m * 0.062)
  if (ada('lipat')) {
    ctx.setLineDash([m * 0.03, m * 0.022])
    ctx.strokeStyle = 'rgb(120 78 34 / 0.75)'
    ctx.lineWidth = m * 0.007
    for (const x of [1 / 3, 2 / 3]) {
      ctx.beginPath()
      ctx.moveTo(W * x, H * 0.03)
      ctx.lineTo(W * x, H * 0.97)
      ctx.stroke()
    }
    ctx.setLineDash([])
  }
  if (ada('motif')) {
    // Three printed stars, at a quarter, half and three quarters of the way across.
    for (const [i, x] of [0.22, 0.5, 0.78].entries()) {
      ctx.fillStyle = [RED, '#2c5d50', '#3f5573'][i]
      khatam(ctx, W * x, H * [0.34, 0.62, 0.38][i], m * 0.11)
      ctx.fill()
      ctx.fillStyle = '#ead9b5'
      khatam(ctx, W * x, H * [0.34, 0.62, 0.38][i], m * 0.055)
      ctx.fill()
    }
  }
  if (ada('cap')) {
    ctx.fillStyle = 'rgb(140 42 28 / 0.88)'
    ctx.beginPath()
    ctx.arc(W * 0.8, H * 0.82, m * 0.085, 0, 7)
    ctx.fill()
    ctx.strokeStyle = '#e9cfa5'
    ctx.lineWidth = m * 0.008
    khatam(ctx, W * 0.8, H * 0.82, m * 0.055)
    ctx.stroke()
  }
}

/** A road map without names: a river, roads, settlements. */
function peta(ctx: Ctx, W: number, H: number, benih: number) {
  const r = acak(benih)
  const garis = (pts: Titik[], warna: string, lebar: number, sengkang?: number[]) => {
    ctx.strokeStyle = warna
    ctx.lineWidth = lebar
    ctx.setLineDash(sengkang ?? [])
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)))
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.lineCap = ctx.lineJoin = 'round'
  const sungai: Titik[] = Array.from({ length: 24 }, (_, i) => [0.18 + 0.1 * Math.sin(i * 0.42) + i * 0.006, i / 23])
  garis(sungai, '#7fa3a0', H * 0.05)
  garis(sungai, '#a9c4bc', H * 0.026)
  garis([[0.25, 0.42], [0.42, 0.36], [0.6, 0.5], [0.8, 0.44], [0.97, 0.58]], RED, H * 0.011, [H * 0.03, H * 0.022])
  garis([[0.42, 0.36], [0.5, 0.16], [0.68, 0.08]], RED, H * 0.009, [H * 0.03, H * 0.022])
  garis([[0.6, 0.5], [0.56, 0.72], [0.7, 0.93]], RED, H * 0.009, [H * 0.03, H * 0.022])
  for (let i = 0; i < 13; i++) {
    const [x, y, s] = [(0.42 + r() * 0.5) * W, (0.62 + r() * 0.3) * H, H * (0.03 + r() * 0.02)]
    ctx.strokeStyle = 'rgb(96 64 30 / 0.7)'
    ctx.lineWidth = H * 0.006
    ctx.beginPath()
    ctx.moveTo(x - s, y)
    ctx.lineTo(x, y - s * 1.2)
    ctx.lineTo(x + s, y)
    ctx.stroke()
  }
  for (const [x, y] of [[0.42, 0.36], [0.6, 0.5], [0.8, 0.44], [0.5, 0.16]]) {
    ctx.fillStyle = INK
    khatam(ctx, x * W, y * H, H * 0.032)
    ctx.fill()
  }
}

const jejak = (ctx: Ctx, s: Titik[], ke: (q: Titik) => Titik) => {
  ctx.beginPath()
  s.forEach((q, i) => {
    const [x, y] = ke(q)
    if (i) ctx.lineTo(x, y)
    else ctx.moveTo(x, y)
  })
  ctx.closePath()
}

const SAIZ: Record<string, [number, number]> = { helai: [0.2, 0.28], label: [0.16, 0.05], alur: [0.3, 0.03], tanda: [0.04, 0.04], nombor: [0.05, 0.05], jalur: [0.3, 0.02], rangka: [0.1, 0.1], cebis: [0.24, 0.32] }

export function lukis(b: Benda): Lukisan {
  const [w0, d0] = b.u ?? SAIZ[b.m] ?? [0.1, 0.1]
  const pola = (b.k ?? '').split(',')
  if (b.m === 'cebis') {
    const [i, n, lain] = pola[0].split('/').map(Number)
    const bentuk = koyakan([w0, d0], n as 2 | 3, lain)[i]
    const k = kotakBentuk(bentuk)
    const [penuh, isi, s] = kanvas(w0, d0)
    kertas(isi, penuh.width, penuh.height, b.w ?? '#e6d4a9', true, 5)
    isiHelai(isi, penuh.width, penuh.height, b, pola)
    const lebih = 0.006
    const c = document.createElement('canvas')
    c.width = Math.round((k.w + lebih) * s)
    c.height = Math.round((k.d + lebih) * s)
    const g = c.getContext('2d')!
    const ke = ([x, y]: Titik): Titik => [(x - k.x + (k.w + lebih) / 2) * s, (y - k.y + (k.d + lebih) / 2) * s]
    // Torn paper shows its pale inside along the tear.
    jejak(g, bentuk, ke)
    g.fillStyle = '#f6ecd2'
    g.strokeStyle = '#f6ecd2'
    g.lineWidth = 0.0028 * s
    g.lineJoin = 'round'
    g.fill()
    g.stroke()
    g.save()
    jejak(g, bentuk, ke)
    g.clip()
    const [x0, y0] = ke([-w0 / 2, -d0 / 2])
    g.drawImage(penuh, x0, y0)
    g.lineWidth = 0.0022 * s
    g.strokeStyle = 'rgb(248 240 218 / 0.8)'
    jejak(g, bentuk, ke)
    g.stroke()
    g.restore()
    return { canvas: c, w: k.w + lebih, d: k.d + lebih, lut: true }
  }
  if (b.m === 'rangka') {
    const [jenis, cebis] = pola[0].split(':')
    if (cebis) {
      const [i, n, lain] = cebis.split('/').map(Number)
      const bentuk = koyakan([w0, d0], n as 2 | 3, lain)[i]
      const k = kotakBentuk(bentuk)
      const [c, ctx, s] = kanvas(k.w + 0.008, k.d + 0.008)
      jejak(ctx, bentuk, ([x, y]) => [(x - k.x) * s + c.width / 2, (y - k.y) * s + c.height / 2])
      garisRangka(ctx, s, b.w)
      return { canvas: c, w: k.w + 0.008, d: k.d + 0.008, lut: true }
    }
    const [c, ctx, s] = kanvas(w0 + 0.008, d0 + 0.008)
    const [W, H] = [c.width, c.height]
    if (jenis === 'bulat') {
      ctx.beginPath()
      ctx.ellipse(W / 2, H / 2, (w0 / 2) * s, (d0 / 2) * s, 0, 0, 7)
    } else if (jenis === 'bintang') khatam(ctx, W / 2, H / 2, (Math.min(w0, d0) / 2) * s)
    else if (jenis === 'panah') {
      ctx.beginPath()
      for (const [x, y] of PANAH) ctx.lineTo(W / 2 + (x * w0 * s) / 2, H / 2 + y * d0 * s)
      ctx.closePath()
    }
    else {
      ctx.beginPath()
      ctx.roundRect(0.004 * s, 0.004 * s, w0 * s, d0 * s, 0.006 * s)
    }
    garisRangka(ctx, s, b.w)
    return { canvas: c, w: w0 + 0.008, d: d0 + 0.008, lut: true }
  }
  const [c, ctx] = kanvas(w0, d0)
  const [W, H] = [c.width, c.height]
  switch (b.m) {
    case 'alur': {
      // Cut into the wood: dark in the depth, a lit lower lip.
      ctx.beginPath()
      ctx.roundRect(0, 0, W, H, H / 2)
      ctx.fillStyle = 'rgb(255 226 176 / 0.4)'
      ctx.fill()
      ctx.beginPath()
      ctx.roundRect(W * 0.004, 0, W * 0.992, H * 0.9, H * 0.45)
      const g = ctx.createLinearGradient(0, 0, 0, H)
      g.addColorStop(0, '#1d0f06')
      g.addColorStop(1, '#4d2e18')
      ctx.fillStyle = g
      ctx.fill()
      return { canvas: c, w: w0, d: d0, lut: true }
    }
    case 'tanda':
      tandaDaftar(ctx, W / 2, H / 2, Math.min(W, H) * 0.46, b.w ?? RED)
      return { canvas: c, w: w0, d: d0, lut: true }
    case 'nombor': {
      const g = ctx.createRadialGradient(W * 0.36, H * 0.3, 0, W / 2, H / 2, W * 0.52)
      g.addColorStop(0, '#f3d692')
      g.addColorStop(0.6, '#b98a3f')
      g.addColorStop(1, '#6f4b1d')
      ctx.fillStyle = g
      khatam(ctx, W / 2, H / 2, W * 0.49)
      ctx.fill()
      ctx.strokeStyle = '#5a3a14'
      ctx.lineWidth = W * 0.03
      khatam(ctx, W / 2, H / 2, W * 0.4)
      ctx.stroke()
      ctx.fillStyle = '#2d1a0a'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `800 ${H * 0.46}px Alegreya, Amiri, serif`
      ctx.fillText(pola[0], W / 2, H * 0.53)
      return { canvas: c, w: w0, d: d0, lut: true }
    }
    case 'jalur': {
      ctx.fillStyle = b.w ?? RED
      ctx.fillRect(0, 0, W, H)
      const petak = W >= H ? H : W
      const n = Math.ceil(Math.max(W, H) / petak)
      ctx.fillStyle = 'rgb(247 232 194 / 0.92)'
      for (let i = 0; i < n * 2; i++) {
        const p = i * petak * 0.62
        ctx.beginPath()
        if (pola[0] === 'titik') {
          if (W >= H) ctx.arc(p, H / 2, petak * 0.17, 0, 7)
          else ctx.arc(W / 2, p, petak * 0.17, 0, 7)
        } else if (pola[0] === 'belang') {
          if (W >= H) ctx.rect(p, 0, petak * 0.24, H)
          else ctx.rect(0, p, W, petak * 0.24)
        }
        ctx.fill()
      }
      for (let i = 0; i < Math.max(W, H); i += 3) {
        ctx.fillStyle = i % 2 ? 'rgb(0 0 0 / 0.07)' : 'rgb(255 255 255 / 0.06)'
        if (W >= H) ctx.fillRect(i, 0, 1.5, H)
        else ctx.fillRect(0, i, W, 1.5)
      }
      return { canvas: c, w: w0, d: d0, lut: false }
    }
    default: {
      const surih = pola.includes('surih')
      if (surih) {
        // Oiled paper: one sees through it.
        ctx.fillStyle = 'rgb(246 236 206 / 0.5)'
        ctx.fillRect(0, 0, W, H)
        ctx.strokeStyle = 'rgb(255 252 240 / 0.8)'
        ctx.lineWidth = Math.min(W, H) * 0.012
        ctx.strokeRect(0, 0, W, H)
      } else kertas(ctx, W, H, b.w ?? '#ecdcb6', pola.includes('tua'), benihOf(b.id))
      isiHelai(ctx, W, H, b, pola)
      const takuk = pola.find((k) => k.startsWith('takuk:'))
      if (takuk) potongTakuk(ctx, W, H, takuk.slice(6))
      return { canvas: c, w: w0, d: d0, lut: surih || !!takuk }
    }
  }
}

/** Notches cut from a sheet: how many along which edge ("atas2"), or one corner cut away ("sudut1" to "sudut4", as one reads). */
function potongTakuk(ctx: Ctx, W: number, H: number, takuk: string) {
  const [, di, n] = /^([a-z]+)(\d)$/.exec(takuk) ?? []
  const m = Math.min(W, H)
  ctx.beginPath()
  if (di === 'sudut') {
    const [x, y] = [n === '1' || n === '3' ? 0 : W, +n < 3 ? 0 : H]
    const [a, b] = [x ? -m * 0.24 : m * 0.24, y ? -m * 0.24 : m * 0.24]
    ctx.moveTo(x, y)
    ctx.lineTo(x + a, y)
    ctx.lineTo(x + a / 2, y + b / 2)
    ctx.lineTo(x, y + b)
    ctx.closePath()
  } else {
    const tegak = di === 'kiri' || di === 'kanan'
    const r = m * 0.075
    for (let i = 0; i < +n; i++) {
      const t = 0.5 + (i - (+n - 1) / 2) * 0.17
      const [x, y] = tegak ? [di === 'kanan' ? W : 0, H * t] : [W * t, di === 'bawah' ? H : 0]
      ctx.moveTo(x + r, y)
      ctx.arc(x, y, r, 0, 7)
    }
  }
  // The cut edge is a little darker than the sheet.
  ctx.strokeStyle = 'rgb(84 52 20 / 0.7)'
  ctx.lineWidth = m * 0.022
  ctx.stroke()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'
}

function garisRangka(ctx: Ctx, s: number, warna = '#f1d9a0') {
  ctx.fillStyle = 'rgb(20 10 4 / 0.2)'
  ctx.fill()
  ctx.setLineDash([0.011 * s, 0.007 * s])
  ctx.lineCap = 'round'
  ctx.lineWidth = 0.0024 * s
  ctx.strokeStyle = warna
  ctx.globalAlpha = 0.85
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.setLineDash([])
}

/** The scribe's hand must be there before a name is written with it. */
export const tulisanSedia = () => Promise.all([document.fonts.load("700 40px 'Amiri'", 'يزيد'), document.fonts.load("800 40px 'Alegreya'", '12')]).then(() => undefined, () => undefined)
