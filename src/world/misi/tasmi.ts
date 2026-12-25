/*
 * The rules of Tasmi' (jenis.ts: Bahagian): what lies on the teacher's table, and whether it agrees with
 * the sources. What is right stays; what is not is pointed to, never answered. Several arrangements may
 * be right: only what each says is checked, not where it lies.
 */
import type { Bahagian, Permainan } from './jenis'

/** A part as laid out so far. p: card to place (or gap to tile). g: chosen cards, lines "a>b:ajar", marked phrases. t: title. x: own words. */
export interface Susunan {
  p?: Record<string, string>
  g?: string[]
  t?: string
  x?: string
}
export interface Semakan {
  ok: boolean
  /** The pieces that do not agree with the sources yet. */
  salah: string[]
  /** Something is still missing. */
  kurang: boolean
}

/** Kinship is the same read from either end. */
const samaArah = (q: string) => (q.endsWith(':kerabat') ? `${q.slice(0, -8).split('>').sort().join('>')}:kerabat` : q)
export const susunanAwal = (b: Bahagian): Susunan => (b.jenis === 'rajah' ? { g: [...(b.mula ?? [])] } : {})
/** Own words: kept, never judged. */
export const HAD_TULIS = 240

export function semak(b: Bahagian, s: Susunan): Semakan {
  const hasil = (salah: string[], kurang: boolean): Semakan => ({ ok: !salah.length && !kurang, salah, kurang })
  switch (b.jenis) {
    case 'isi': {
      const p = s.p ?? {}
      const ruang = Object.keys(b.ruang)
      return hasil(ruang.filter((r) => p[r] && !b.ruang[r].includes(p[r])), ruang.some((r) => !p[r]))
    }
    case 'pasang':
    case 'asing':
    case 'peta': {
      const p = s.p ?? {}
      const milik = b.kad.filter((k) => !b.lebih?.includes(k))
      const letak = Object.keys(p)
      // Where a place holds one card, a second in the same place says nothing new.
      const dua = (k: string) => satuSaja(b) && letak.find((q) => p[q] === p[k]) !== k
      return hasil(letak.filter((k) => !(b.jawab[k] ?? []).includes(p[k]) || dua(k)), milik.some((k) => !p[k]))
    }
    case 'rajah': {
      const g = s.g ?? []
      const [ada, perlu] = [g.map(samaArah), b.jawab.map(samaArah)]
      return hasil(g.filter((_, i) => !perlu.includes(ada[i])), perlu.some((q) => !ada.includes(q)))
    }
    case 'garis': {
      const g = s.g ?? []
      const perlu = b.teks.flatMap((t) => t.jawab.map((n) => `${t.id}.${n}`))
      const boleh = b.teks.flatMap((t) => (t.boleh ?? []).map((n) => `${t.id}.${n}`))
      return hasil(g.filter((q) => !perlu.includes(q) && !boleh.includes(q)), perlu.some((q) => !g.includes(q)))
    }
    case 'bukti':
    case 'sebab':
    case 'pilih':
    case 'tanda': {
      const g = s.g ?? []
      return hasil(g.filter((q) => !b.jawab.includes(q) && !b.boleh?.includes(q)), b.satu ? !g.length : b.jawab.some((q) => !g.includes(q)))
    }
    case 'halaman': {
      const g = s.g ?? []
      const salah = g.filter((q) => b.salah.includes(q))
      if (s.t && s.t !== 'sendiri' && !b.tajukBetul.includes(s.t)) salah.push(s.t)
      const tajuk = s.t === 'sendiri' ? !!s.x?.trim() : !!s.t
      return hasil(salah, !tajuk || b.wajib.some((set) => !set.some((q) => g.includes(q))))
    }
  }
}

/** Takes back what was wrong; what was right stays where it lies. */
export function tinggalBetul(b: Bahagian, s: Susunan): Susunan {
  const { salah } = semak(b, s)
  if (!salah.length) return s
  const p = s.p && Object.fromEntries(Object.entries(s.p).filter(([k]) => !salah.includes(k)))
  const g = s.g?.filter((q) => !salah.includes(q))
  return { ...s, ...(p && { p }), ...(g && { g }), ...(s.t && salah.includes(s.t) && { t: undefined }) }
}

/** Each place holds one card only. */
const satuSaja = (b: Bahagian) => b.jenis === 'pasang' || ('satu' in b && !!b.satu)

/** Puts a card in a place, or takes it back (`ke` null). */
export function taruh(b: Bahagian, s: Susunan, kad: string, ke: string | null): Susunan {
  const p = { ...s.p }
  if (b.jenis === 'isi') {
    // The gap holds the tile: a tile lies in one gap, a gap holds one tile.
    for (const r of Object.keys(p)) if (p[r] === kad && (b.jubin.filter((j) => j === kad).length < 2 || r === ke)) delete p[r]
    if (ke) p[ke] = kad
    return { ...s, p }
  }
  delete p[kad]
  if (ke) {
    if (satuSaja(b)) for (const k of Object.keys(p)) if (p[k] === ke) delete p[k]
    p[kad] = ke
  }
  return { ...s, p }
}

/** Chooses or leaves a card, a line or a phrase. */
export function pilih(b: Bahagian, s: Susunan, id: string): Susunan {
  const g = s.g ?? []
  if (g.includes(id)) return { ...s, g: g.filter((q) => q !== id) }
  return { ...s, g: 'satu' in b && b.satu ? [id] : [...g, id] }
}

/** Draws a line between two names; the same two joined the other way, or by the same line, are redrawn. */
export function sambung(s: Susunan, dari: string, ke: string, garis: string): Susunan {
  if (dari === ke) return s
  const g = (s.g ?? []).filter((q) => {
    const [pasangan, jenis] = q.split(':')
    return !(jenis === garis && (pasangan === `${dari}>${ke}` || pasangan === `${ke}>${dari}`))
  })
  return { ...s, g: [...g, `${dari}>${ke}:${garis}`] }
}

/** A game is accepted when every part agrees. */
export const lulus = (m: Permainan, s: Record<string, Susunan>) => m.bahagian.every((b) => semak(b, s[b.id] ?? susunanAwal(b)).ok)

/** The arrangement the sources give: for the tests, never shown. */
export function contoh(b: Bahagian): Susunan {
  switch (b.jenis) {
    case 'isi':
      return { p: Object.fromEntries(Object.entries(b.ruang).map(([r, t]) => [r, t[0]])) }
    case 'pasang':
    case 'asing':
    case 'peta': {
      const p: Record<string, string> = {}
      for (const [k, v] of Object.entries(b.jawab)) p[k] = (satuSaja(b) && v.find((q) => !Object.values(p).includes(q))) || v[0]
      return { p }
    }
    case 'rajah':
      return { g: [...b.jawab] }
    case 'garis':
      return { g: b.teks.flatMap((t) => t.jawab.map((n) => `${t.id}.${n}`)) }
    case 'halaman':
      return { t: b.tajukBetul[0], g: b.wajib.map((w) => w[0]) }
    default:
      return { g: b.satu ? [b.jawab[0]] : [...b.jawab] }
  }
}

/** The same mixed order every time, so that a table left half done looks the same later. */
export function kocok<T>(senarai: readonly T[], benih: string): T[] {
  let h = [...benih].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5381)
  const out = [...senarai]
  for (let i = out.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0
    const j = Math.floor((h / 4294967296) * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
