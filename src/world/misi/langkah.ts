/*
 * The rules of what is done by hand at a table (jenis.ts: Peringkat), without any drawing: a stage, how
 * far it has come, and one action. The 3D table and the list of buttons beside it both go through here,
 * so either way of playing gives the same result. Nothing is lost by a wrong try, and nothing is timed.
 */
import type { Peringkat, Tolak } from './jenis'

/** How far a stage has come; small and plain, as it is kept in the save. */
export interface Kerja {
  /** What is done, in order: opened, taken, "piece>place", pressed, moves. */
  ok: string[]
  /** Amounts: how far slid, how far turned, how much water, how many of each. */
  n: Record<string, number>
  /** Tries that did not fit, since the last that did. */
  silap: number
}
export const mula = (p: Peringkat): Kerja => {
  const n: Record<string, number> = {}
  if (p.jenis === 'geser')
    for (const g of p.benda) {
      n[g.id] = g.mula
      if (g.lintang) n[`${g.id}~`] = g.lintang.mula
    }
  if (p.jenis === 'padan' && p.putar) Object.assign(n, p.putar)
  return { ok: [], n, silap: 0 }
}

export type Tindakan =
  | { buat: 'tekan'; id: string }
  | { buat: 'letak'; id: string; ke: string }
  | { buat: 'putar'; id: string }
  | { buat: 'nilai'; id: string; nilai: number }
  | { buat: 'tukar'; id: string; tambah: number }
  | { buat: 'jalan'; arah: Arah }
  | { buat: 'undur' }
  | { buat: 'semula' }
export type Arah = 'U' | 'S' | 'T' | 'B'

/** Within this much of the right place a slid thing settles there by itself. */
const DEKAT = 0.055
const bulat = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000

export const letakDi = (s: Kerja, keping: string) => s.ok.find((o) => o.startsWith(`${keping}>`))?.split('>')[1] ?? null
export const isiSlot = (s: Kerja, slot: string) => s.ok.find((o) => o.endsWith(`>${slot}`))?.split('>')[0] ?? null

const betul = (s: Kerja, id: string): Kerja => (s.ok.includes(id) ? s : { ...s, ok: [...s.ok, id], silap: 0 })
const silap = (s: Kerja): Kerja => ({ ...s, silap: s.silap + 1 })

/* ------------------------------------------------------------------ crates */

const HALA: Record<Arah, [number, number]> = { U: [0, -1], S: [0, 1], B: [-1, 0], T: [1, 0] }
/** Where the traveller and the crates are after the moves made so far. */
export function dermaga(p: Tolak, gerak: string[]) {
  let [x, y] = p.mula
  const peti = p.peti.map(([a, b]) => [a, b] as [number, number])
  const kosong = (a: number, b: number) => (p.petak[b]?.[a] ?? '#') !== '#'
  for (const g of gerak) {
    const [dx, dy] = HALA[g as Arah]
    const [a, b] = [x + dx, y + dy]
    const c = peti.find((q) => q[0] === a && q[1] === b)
    if (!kosong(a, b)) continue
    if (c) {
      const [m, n] = [a + dx, b + dy]
      if (!kosong(m, n) || peti.some((q) => q[0] === m && q[1] === n)) continue
      c[0] = m
      c[1] = n
    }
    x = a
    y = b
  }
  return { x, y, peti, siap: peti.every(([a, b]) => p.petak[b][a] === 'o') }
}

/* ------------------------------------------------------------------ one action */

export function langkah(p: Peringkat, s: Kerja, a: Tindakan): Kerja {
  if (siap(p, s)) return s
  if (a.buat === 'semula') return mula(p)
  switch (p.jenis) {
    case 'cari': {
      if (a.buat !== 'tekan') return s
      const tempat = p.tempat.find((t) => t.id === a.id)
      if (tempat) {
        if (s.ok.includes(tempat.id)) return s
        const buka = betul(s, tempat.id)
        // Nothing there: one more look that found nothing.
        return tempat.isi ? buka : { ...buka, silap: s.silap + 1 }
      }
      const asal = p.tempat.find((t) => t.isi?.id === a.id)
      return asal && s.ok.includes(asal.id) ? betul(s, a.id) : s
    }
    case 'padan': {
      if (a.buat === 'putar') return p.putar && a.id in p.putar && !letakDi(s, a.id) ? { ...s, n: { ...s.n, [a.id]: ((s.n[a.id] ?? 0) + 1) % 4 } } : s
      if (a.buat === 'undur') return p.tertib || !s.ok.length ? s : { ...s, ok: s.ok.slice(0, -1) }
      if (a.buat !== 'letak' || letakDi(s, a.id) || isiSlot(s, a.ke)) return s
      const slot = p.slot.find((q) => q.id === a.ke)
      if (!slot) return s
      const giliran = !p.tertib || p.slot.findIndex((q) => !isiSlot(s, q.id)) === p.slot.indexOf(slot)
      const tegak = !p.putar || !(s.n[a.id] ?? 0)
      const atas = !p.susun || p.keping.find((k) => !letakDi(s, k.id))?.id === a.id
      return slot.terima.includes(a.id) && giliran && tegak && atas ? betul(s, `${a.id}>${a.ke}`) : silap(s)
    }
    case 'geser': {
      if (a.buat !== 'nilai') return s
      const [id, lintang] = a.id.endsWith('~') ? [a.id.slice(0, -1), true] : [a.id, false]
      const g = p.benda.find((q) => q.id === id)
      if (!g || s.ok.includes(id)) return s
      const n = { ...s.n, [a.id]: bulat(a.nilai) }
      const tepat = Math.abs(n[id] - g.sasar) < DEKAT && (!g.lintang || Math.abs(n[`${id}~`] - g.lintang.sasar) < DEKAT)
      if (!tepat) return lintang && !g.lintang ? s : { ...s, n }
      n[id] = g.sasar
      if (g.lintang) n[`${id}~`] = g.lintang.sasar
      return betul({ ...s, n }, id)
    }
    case 'gosok':
      return a.buat === 'tekan' && /^\d+-\d+$/.test(a.id) ? betul(s, a.id) : s
    case 'tekan': {
      if (a.buat !== 'tekan' || s.ok.includes(a.id) || !p.titik.some((t) => t.id === a.id)) return s
      const giliran = !p.tertib || p.titik.find((t) => !s.ok.includes(t.id))?.id === a.id
      return giliran ? betul(s, a.id) : silap(s)
    }
    case 'isi': {
      if (a.buat !== 'tukar') return s
      const air = (s.n.air ?? 0) + a.tambah
      if (![p.besar, p.kecil, -p.kecil].includes(a.tambah) || air < 0) return s
      // Over the brim: it runs off, and the vessel is no fuller than full.
      return air > p.penuh ? silap({ ...s, n: { air: p.penuh } }) : { ...s, n: { air }, silap: 0 }
    }
    case 'tolak': {
      if (a.buat === 'undur') return { ...s, ok: s.ok.slice(0, -1) }
      if (a.buat !== 'jalan') return s
      const kini = dermaga(p, s.ok)
      const ke = dermaga(p, [...s.ok, a.arah])
      return kini.x === ke.x && kini.y === ke.y ? s : { ...s, ok: [...s.ok, a.arah] }
    }
    case 'ambil': {
      if (a.buat === 'tukar') {
        if (!p.barang.some((b) => b.id === a.id)) return s
        const n = Math.max(0, Math.min(5, (s.n[a.id] ?? 0) + a.tambah))
        return { ...s, n: { ...s.n, [a.id]: n } }
      }
      if (a.buat !== 'tekan' || a.id !== 'bayar') return s
      return p.barang.every((b) => (s.n[b.id] ?? 0) === (p.senarai[b.id] ?? 0)) ? betul(s, 'bayar') : silap(s)
    }
  }
}

/** Share of a sheet that has to be rubbed before the rest shows by itself. */
const CUKUP = 0.8

/** How many are done, of how many. */
export function kiraan(p: Peringkat, s: Kerja): [number, number] {
  switch (p.jenis) {
    case 'cari': {
      const semua = p.tempat.filter((t) => t.isi)
      return [semua.filter((t) => s.ok.includes(t.isi!.id)).length, semua.length]
    }
    case 'padan':
      // A place that takes nothing is only there to be told apart.
      return [s.ok.length, p.slot.filter((q) => q.terima.length).length]
    case 'geser':
      return [s.ok.length, p.benda.length]
    case 'gosok': {
      const semua = p.petak[0] * p.petak[1]
      return s.ok.length >= semua * CUKUP ? [semua, semua] : [s.ok.length, semua]
    }
    case 'tekan':
      return [s.ok.length, p.titik.length]
    case 'isi':
      return [s.n.air ?? 0, p.tanda]
    case 'tolak': {
      const { peti } = dermaga(p, s.ok)
      return [peti.filter(([a, b]) => p.petak[b][a] === 'o').length, peti.length]
    }
    case 'ambil': {
      const semua = Object.values(p.senarai).reduce((a, b) => a + b, 0)
      if (s.ok.includes('bayar')) return [semua, semua]
      return [Object.entries(p.senarai).reduce((a, [id, n]) => a + Math.min(n, s.n[id] ?? 0), 0), semua]
    }
  }
}

export function siap(p: Peringkat, s: Kerja): boolean {
  if (p.jenis === 'ambil') return s.ok.includes('bayar')
  const [ada, semua] = kiraan(p, s)
  return ada === semua
}

/** A list of actions that finishes a stage from here: for the last step of help, and for the tests. */
export function seterusnya(p: Peringkat, s: Kerja): Tindakan | null {
  if (siap(p, s)) return null
  switch (p.jenis) {
    case 'cari': {
      const ada = p.tempat.find((t) => t.isi && !s.ok.includes(t.isi.id))!
      return { buat: 'tekan', id: s.ok.includes(ada.id) ? ada.isi!.id : ada.id }
    }
    case 'padan': {
      const slot = p.slot.find((q) => q.terima.length && !isiSlot(s, q.id))!
      const id = slot.terima.find((k) => !letakDi(s, k))
      if (!id) return null
      return p.putar && (s.n[id] ?? 0) ? { buat: 'putar', id } : { buat: 'letak', id, ke: slot.id }
    }
    case 'geser': {
      const g = p.benda.find((q) => !s.ok.includes(q.id))!
      if (g.lintang && Math.abs(s.n[`${g.id}~`] - g.lintang.sasar) >= DEKAT) return { buat: 'nilai', id: `${g.id}~`, nilai: g.lintang.sasar }
      return { buat: 'nilai', id: g.id, nilai: g.sasar }
    }
    case 'gosok':
      for (let r = 0; r < p.petak[1]; r++) for (let c = 0; c < p.petak[0]; c++) if (!s.ok.includes(`${c}-${r}`)) return { buat: 'tekan', id: `${c}-${r}` }
      return null
    case 'tekan':
      return { buat: 'tekan', id: p.titik.find((t) => !s.ok.includes(t.id))!.id }
    case 'isi': {
      const kurang = p.tanda - (s.n.air ?? 0)
      return { buat: 'tukar', id: 'air', tambah: kurang >= p.besar ? p.besar : kurang > 0 ? p.kecil : -p.kecil }
    }
    case 'tolak': {
      const jalan = cariJalan(p, s.ok)
      return jalan?.length ? { buat: 'jalan', arah: jalan[0] } : { buat: 'undur' }
    }
    case 'ambil': {
      const kurang = p.barang.find((b) => (s.n[b.id] ?? 0) !== (p.senarai[b.id] ?? 0))
      return kurang ? { buat: 'tukar', id: kurang.id, tambah: (s.n[kurang.id] ?? 0) < (p.senarai[kurang.id] ?? 0) ? 1 : -1 } : { buat: 'tekan', id: 'bayar' }
    }
  }
}

/** Shortest way to have every crate on its mark, or null when it cannot be done from here. */
export function cariJalan(p: Tolak, dari: string[]): Arah[] | null {
  const kunci = (d: ReturnType<typeof dermaga>) => `${d.x},${d.y};${d.peti.map((q) => q.join()).sort().join(' ')}`
  const awal = dermaga(p, dari)
  const lihat = new Set([kunci(awal)])
  let depan: Arah[][] = [[]]
  while (depan.length && lihat.size < 60000) {
    const nanti: Arah[][] = []
    for (const j of depan) {
      const kini = dermaga(p, [...dari, ...j])
      if (kini.siap) return j
      for (const arah of ['U', 'S', 'T', 'B'] as const) {
        const ke = dermaga({ ...p, mula: [kini.x, kini.y], peti: kini.peti }, [arah])
        const k = kunci(ke)
        if (lihat.has(k)) continue
        lihat.add(k)
        nanti.push([...j, arah])
      }
    }
    depan = nanti
  }
  return null
}
