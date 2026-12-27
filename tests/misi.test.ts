import { readFileSync, readdirSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { GURU, lanjutTerbuka } from '../src/world/misi/alir'
import { BUKTI, IMAM, kodOf } from '../src/world/misi/bukti'
import type { Bahagian, Benda, KandunganKota, Misi, Peringkat, V3 } from '../src/world/misi/jenis'
import { fromSaved, JOURNEY, MISSIONS, missionsOf, newState, toSaved } from '../src/world/misi/keadaan'
import { gerakIring, laluan, mulaIring, sampai } from '../src/world/misi/iring'
import { langkah, mula, seterusnya, siap } from '../src/world/misi/langkah'
import { useKandungan } from '../src/world/misi/muat'
import { ANGKAT_CETAK, angkatKertas, kotakBentuk, koyakan, type Titik } from '../src/world/misi/meja/bentuk'
import { ORANG, penduduk } from '../src/world/misi/orang'
import { useMisi } from '../src/world/misi/store'
import { usePlace } from '../src/app/place'
import { playerPosition } from '../src/world/madinah/playerState'
import { SEJARAH, rujukanSejarah, sejarahOrang } from '../src/world/misi/sejarah'
import { contoh, lulus, semak, type Susunan } from '../src/world/misi/tasmi'
import { rehal } from '../src/world/misi/tempat'
import { forbidden } from '../src/world/madinah/mounts'
import { TULISAN } from '../src/world/misi/tulisan'
import { enter, type City } from '../src/world/kota/masuk'
import { PLACE_IDS, type PlaceId } from '../src/world/kota/kota'
import { buildHouses } from '../src/world/madinah/houses'
import { buildCrowd, CROWD, madinahCrowd, standsFree } from '../src/world/madinah/ramai'
import { cityCrowd } from '../src/world/kota/warga'
import { orangMisi } from '../src/world/misi/orang'

/*
 * The missions as data: every table can be finished, every game of Tasmi' accepts what the sources say and
 * nothing else, every word is there in three languages, and everyone stands where one can walk up to them.
 */
// What the stores ask a browser for as they are loaded.
vi.hoisted(() => {
  const kosong = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }
  Object.assign(globalThis, { localStorage: kosong, sessionStorage: kosong, window: globalThis, location: { search: '', hash: '' }, addEventListener: () => undefined, document: { documentElement: {}, addEventListener: () => undefined } })
})

const BAHASA = ['ms', 'en', 'ar'] as const
type Teks = { [k: string]: Teks | string | string[] | undefined }
const baca = (nama: string) => JSON.parse(readFileSync(new URL(`../src/content/misi/${nama}.json`, import.meta.url), 'utf8')) as Teks
const ambil = (t: Teks, kunci: string) => kunci.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Teks)[k] : undefined), t)
const FAIL = import.meta.glob<KandunganKota>('../src/world/misi/kandungan/*.ts', { eager: true })
const KANDUNGAN = Object.fromEntries(Object.entries(FAIL).map(([p, k]) => [/(\w+)\.ts$/.exec(p)![1], k.misi])) as Partial<Record<PlaceId, Record<string, Misi>>>
const KOTA = JOURNEY.filter((c) => KANDUNGAN[c])
const semuaMisi = KOTA.flatMap((c) => Object.entries(KANDUNGAN[c]!).map(([id, m]) => ({ kota: c, id, m })))
const peringkatOf = (m: Misi) => (['a', 'b', 'bantu'] as const).flatMap((l) => m[l].peringkat.map((p, i) => ({ l, i, p })))
const bahagianOf = (m: Misi) => m.tasmi.flatMap((t, n) => t.bahagian.map((b) => ({ n: n + 1, b })))

const MODEL = (() => {
  const b = readFileSync(new URL('../public/models/misi/barang.glb', import.meta.url))
  const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { nodes: { name: string }[] }
  return new Set(json.nodes.map((n) => n.name))
})()
const PERABOT_JUGA = new Set(['meja_tulis', 'rak', 'kusyen'])
const RATA = new Set(['helai', 'cebis', 'rangka', 'alur', 'tanda', 'nombor', 'jalur', 'label', 'tali', 'petak'])

/** Everything that lies on a table. */
function benda(p: Peringkat): Benda[] {
  const out = [...(p.hias ?? []), ...(p.akhir ?? [])]
  switch (p.jenis) {
    case 'cari':
      p.tempat.forEach((t) => out.push(t.benda, ...(t.isi ? [t.isi] : [])))
      break
    case 'padan':
      out.push(...p.keping)
      p.slot.forEach((s) => s.rupa && out.push(s.rupa))
      break
    case 'geser':
      p.benda.forEach((g) => out.push(g.benda))
      break
    case 'gosok':
      out.push(p.helai)
      break
    case 'tekan':
      p.titik.forEach((t) => out.push(...[t.benda, t.jadi].filter((b): b is Benda => !!b)))
      break
    case 'ambil':
      out.push(...p.barang)
  }
  return out.flatMap((b) => [b, ...(b.lekat ?? [])])
}
/** What the buttons beside the table name. */
function dinamakan(p: Peringkat): string[] {
  switch (p.jenis) {
    case 'cari':
      return p.tempat.flatMap((t) => [t.id, ...(t.isi ? [t.isi.id] : [])])
    case 'padan':
      return [...p.keping.map((k) => k.id), ...p.slot.map((s) => s.id)]
    case 'geser':
      return p.benda.map((g) => g.id)
    case 'tekan':
      return p.titik.map((t) => t.id)
    case 'ambil':
      return p.barang.map((b) => b.id)
    default:
      return []
  }
}

/** A sheet of paper as it lies on the table: which part of it is there, and how high it stands. */
type Lembar = { id: string; at: V3; r: number; s: number; w: number; d: number; datar: boolean; cetak?: true; ada: (x: number, z: number) => boolean }
const dalamPoli = (p: Titik[], x: number, y: number) =>
  p.reduce((dalam, [a, b], i) => {
    const [c, d] = p[(i || p.length) - 1]
    return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !dalam : dalam
  }, false)
function lembar(b: Benda, at = b.at, r = b.r ?? 0): Lembar[] {
  const pola = (b.k ?? '').split(',')
  // The mark of a place, drawn flat upon what lies there.
  if (['rangka', 'tanda', 'alur'].includes(b.m)) return [{ id: b.id, at, r: (r * Math.PI) / 180, s: b.s ?? 1, w: b.u?.[0] ?? 0.2, d: b.u?.[1] ?? 0.28, cetak: true, datar: true, ada: () => true }]
  if (!['helai', 'cebis'].includes(b.m) || b.c || pola.includes('surih')) return []
  const u = b.u ?? (b.m === 'cebis' ? [0.24, 0.32] : [0.2, 0.28])
  const asas = { id: b.id, at, r: (r * Math.PI) / 180, s: b.s ?? 1, datar: pola.includes('datar') }
  if (b.m === 'helai') return [{ ...asas, w: u[0], d: u[1], ada: () => true }]
  const [i, n, lain] = pola[0].split('/').map(Number)
  const bentuk = koyakan(u, n as 2 | 3, lain)[i]
  const k = kotakBentuk(bentuk)
  return [{ ...asas, w: k.w + 0.006, d: k.d + 0.006, ada: (x, z) => dalamPoli(bentuk, x + k.x, z + k.y) }]
}
/** Every sheet of a stage, as it begins and when it is done. */
function helaian(p: Peringkat): Lembar[][] {
  const hias = (p.hias ?? []).flatMap((b) => lembar(b))
  const akhir = [...hias, ...(p.akhir ?? []).flatMap((b) => lembar(b))]
  switch (p.jenis) {
    case 'padan':
      return [
        [...hias, ...p.keping.flatMap((b) => lembar(b, b.at, (b.r ?? 0) + 90 * (p.putar?.[b.id] ?? 0))), ...p.slot.flatMap((q) => (q.rupa ? lembar(q.rupa) : []))],
        [...akhir, ...p.slot.flatMap((q) => p.keping.filter((k) => k.id === q.terima[0]).flatMap((k) => (q.c ? [] : lembar(k, q.at, q.r ?? 0))))],
      ]
    case 'geser':
      return [0, 1].map((n) => [...(n ? akhir : hias), ...p.benda.flatMap((g) => lembar(g.benda, g.dari.map((v, i) => v + n * ((g.ke[i] - v) * g.sasar + (g.lintang ? g.lintang.ke[i] * g.lintang.sasar : 0))) as V3))])
    case 'gosok':
      return [[...akhir, ...lembar(p.helai)]]
    case 'tekan':
      return [[...hias, ...p.titik.flatMap((t) => (t.benda ? lembar(t.benda) : []))], [...akhir, ...p.titik.flatMap((t) => (t.jadi ? lembar(t.jadi) : []))]]
    case 'cari':
      return [[...hias, ...p.tempat.flatMap((t) => [...lembar(t.benda), ...(t.isi ? lembar(t.isi) : [])])]]
    default:
      return [hias, akhir]
  }
}
/** How far the lower of two sheets comes up through the upper one, metres; below 0 it stays under it. */
function tembus(a: Lembar, b: Lembar) {
  const [bawah, atas] = a.at[1] <= b.at[1] ? [a, b] : [b, a]
  const tinggi = (q: Lembar, x: number, z: number) => {
    const [dx, dz, k, s] = [(x - q.at[0]) / q.s, (z - q.at[2]) / q.s, Math.cos(q.r), Math.sin(q.r)]
    const [lx, lz] = [dx * k - dz * s, dx * s + dz * k]
    const [nx, nz] = [(lx / q.w) * 2, (lz / q.d) * 2]
    if (Math.abs(nx) > 0.99 || Math.abs(nz) > 0.99 || !q.ada(lx, lz)) return null
    return q.at[1] + (q.cetak ? ANGKAT_CETAK : q.datar ? 0.0012 : angkatKertas(nx, nz, q.w, q.d)) * q.s
  }
  let paling = -Infinity
  for (let i = 0; i <= 40; i++)
    for (let j = 0; j <= 40; j++) {
      const [lx, lz] = [((i / 20 - 1) * atas.w * atas.s) / 2, ((j / 20 - 1) * atas.d * atas.s) / 2]
      const [x, z] = [atas.at[0] + lx * Math.cos(atas.r) + lz * Math.sin(atas.r), atas.at[2] - lx * Math.sin(atas.r) + lz * Math.cos(atas.r)]
      const [ha, hb] = [tinggi(atas, x, z), tinggi(bawah, x, z)]
      if (ha !== null && hb !== null) paling = Math.max(paling, hb - ha)
    }
  return { bawah: bawah.id, atas: atas.id, mm: paling * 1000 }
}

describe('misi: meja', () => {
  it('no sheet of paper comes up through the one that lies on it', () => {
    const salah: string[] = []
    for (const { id, m } of semuaMisi)
      for (const { l, i, p } of peringkatOf(m))
        helaian(p).forEach((q, n) =>
          q.forEach((a, k) =>
            q.slice(k + 1).forEach((b) => {
              if (a.cetak && b.cetak) return
              const t = tembus(a, b)
              if (t.mm > -0.3) salah.push(`${id}.${l}.${i} ${p.jenis} ${n ? 'done' : 'begun'}: ${t.bawah} through ${t.atas}, ${t.mm.toFixed(1)} mm`)
            }),
          ),
        )
    expect(salah).toEqual([])
  })

  it('every city met so far has its three missions', () => {
    for (const c of KOTA) expect(Object.keys(KANDUNGAN[c]!)).toEqual(missionsOf(c))
  })

  it('every table can be finished, starts unfinished, and only uses things that exist', () => {
    const salah: string[] = []
    for (const { id, m } of semuaMisi)
      for (const { l, i, p } of peringkatOf(m)) {
        const di = `${id}.${l}.${i} ${p.jenis}`
        let s = mula(p)
        if (siap(p, s)) salah.push(`${di}: done before it begins`)
        for (let n = 0; n < 400 && !siap(p, s); n++) {
          const a = seterusnya(p, s)
          if (!a) break
          const ke = langkah(p, s, a)
          if (ke === s) break
          s = ke
        }
        if (!siap(p, s)) salah.push(`${di}: cannot be finished`)
        if (s.silap) salah.push(`${di}: the way shown makes mistakes`)
        // The cross slide is how far it goes, not where to: it never leaves the table.
        if (p.jenis === 'geser') for (const g of p.benda) if (g.lintang && g.lintang.ke[1] !== 0) salah.push(`${di}: ${g.id} slides off the table`)
        for (const b of benda(p)) if (!MODEL.has(b.m) && !RATA.has(b.m) && !PERABOT_JUGA.has(b.m)) salah.push(`${di}: no model ${b.m}`)
        for (const b of benda(p)) for (const t of (b.t ?? '').split('|').filter(Boolean)) if (!TULISAN[t]) salah.push(`${di}: no writing ${t}`)
        const nama = p.jenis === 'padan' ? [...p.keping, ...p.slot].map((q) => q.id) : dinamakan(p)
        if (new Set(nama).size !== nama.length) salah.push(`${di}: a name used twice`)
      }
    expect(salah).toEqual([])
  })
})

/** Some way to spoil each part: what a pupil could hand in that no source supports, or that leaves something out. */
function rosak(b: Bahagian): [string, Susunan][] {
  const c = contoh(b)
  const out: [string, Susunan][] = [['empty', b.jenis === 'rajah' && b.mula ? { g: [...b.mula] } : {}]]
  const g = c.g ?? []
  switch (b.jenis) {
    case 'isi':
      for (const r of Object.keys(b.ruang)) {
        out.push([`gap ${r} left`, { p: Object.fromEntries(Object.entries(c.p!).filter(([k]) => k !== r)) }])
        for (const j of new Set(b.jubin)) if (!b.ruang[r].includes(j)) out.push([`gap ${r} = ${j}`, { p: { ...c.p, [r]: j } }])
      }
      break
    case 'pasang':
    case 'asing':
    case 'peta':
      for (const k of b.kad) {
        if (b.lebih?.includes(k)) {
          for (const t of b.bekas) if (!b.jawab[k]?.includes(t)) out.push([`${k} does not belong, put in ${t}`, { p: { ...c.p, [k]: t } }])
          continue
        }
        out.push([`${k} left out`, { p: Object.fromEntries(Object.entries(c.p!).filter(([q]) => q !== k)) }])
        for (const t of b.bekas) if (!b.jawab[k].includes(t)) out.push([`${k} in ${t}`, { p: { ...c.p, [k]: t } }])
      }
      break
    case 'rajah':
      for (const q of b.jawab) {
        out.push([`${q} missing`, { g: g.filter((x) => x !== q) }])
        const [ab, jenis] = q.split(':')
        const [a, z] = ab.split('>')
        if (jenis !== 'kerabat') out.push([`${q} turned round`, { g: [...g.filter((x) => x !== q), `${z}>${a}:${jenis}`] }])
        for (const lain of b.garis) if (lain !== jenis && !b.jawab.includes(`${ab}:${lain}`)) out.push([`${q} as ${lain}`, { g: [...g.filter((x) => x !== q), `${ab}:${lain}`] }])
      }
      break
    case 'garis':
      for (const t of b.teks)
        for (let n = 0; n < t.frasa; n++) {
          const q = `${t.id}.${n}`
          if (t.jawab.includes(n)) out.push([`${q} not marked`, { g: g.filter((x) => x !== q) }])
          else if (!t.boleh?.includes(n)) out.push([`${q} marked as well`, { g: [...g, q] }])
        }
      break
    case 'halaman':
      for (const t of b.tajuk) if (!b.tajukBetul.includes(t)) out.push([`title ${t}`, { ...c, t }])
      out.push(['no title', { ...c, t: undefined }], ['nothing in it', { ...c, g: [] }])
      for (const q of b.salah) out.push([`with ${q}`, { ...c, g: [...g, q] }])
      break
    default:
      for (const q of b.kad) if (!b.jawab.includes(q) && !b.boleh?.includes(q)) out.push([`with ${q}`, { g: b.satu ? [q] : [...g, q] }])
      if (!b.satu) for (const q of b.jawab) out.push([`without ${q}`, { g: g.filter((x) => x !== q) }])
  }
  return out
}

describe('misi: Tasmi‘', () => {
  it('two games each; what the sources say passes, anything else does not', () => {
    const salah: string[] = []
    for (const { id, m } of semuaMisi) {
      if (m.tasmi.length !== 2) salah.push(`${id}: ${m.tasmi.length} games`)
      m.tasmi.forEach((t, n) => {
        if (!lulus(t, Object.fromEntries(t.bahagian.map((b) => [b.id, contoh(b)])))) salah.push(`${id}.${n + 1}: the model answer is refused`)
        if (new Set(t.bahagian.map((b) => b.id)).size !== t.bahagian.length) salah.push(`${id}.${n + 1}: two parts with one name`)
      })
      for (const { n, b } of bahagianOf(m)) {
        const ujian = rosak(b)
        if (ujian.length < 2) salah.push(`${id}.${n}.${b.id}: nothing can go wrong in it`)
        for (const [apa, s] of ujian) if (semak(b, s).ok) salah.push(`${id}.${n}.${b.id}: accepted: ${apa}`)
        if ('kad' in b && new Set(b.kad).size !== b.kad.length) salah.push(`${id}.${n}.${b.id}: a card twice`)
        if ('kad' in b && 'jawab' in b && Array.isArray(b.jawab) && b.jenis !== 'rajah') for (const q of b.jawab) if (!b.kad.includes(q)) salah.push(`${id}.${n}.${b.id}: answer ${q} is no card`)
        if (b.jenis === 'rajah') for (const q of [...b.jawab, ...(b.mula ?? [])]) for (const nama of q.split(':')[0].split('>')) if (!b.kad.includes(nama)) salah.push(`${id}.${n}.${b.id}: ${nama} is no card`)
        if (b.jenis === 'isi') for (const [r, t] of Object.entries(b.ruang)) for (const j of t) if (!b.jubin.includes(j)) salah.push(`${id}.${n}.${b.id}: no tile ${j} for gap ${r}`)
      }
    }
    expect(salah).toEqual([])
  })

  it('every statement used is in the register, and what is asked for has been taught', () => {
    const salah: string[] = []
    for (const { id, m } of semuaMisi) {
      const diajar = new Set([...m.a.bukti, ...m.b.bukti, ...m.ajar])
      for (const k of diajar) if (!BUKTI[k]) salah.push(`${id}: ${k}`)
      if (!m.ajar.length) salah.push(`${id}: lesson without statements`)
      for (const { n, b } of bahagianOf(m)) if (b.jenis === 'bukti' || b.jenis === 'asing' || b.jenis === 'pilih') for (const q of Array.isArray(b.jawab) ? b.jawab : b.kad) if (BUKTI[q] && !diajar.has(q)) salah.push(`${id}.${n}.${b.id}: ${q} asked before it is taught`)
    }
    for (const i of IMAM) for (const k of [...i.bukti, ...(i.bawah ?? []).flatMap((q) => q.bukti)]) if (!BUKTI[k]) salah.push(`profile ${i.id}: ${k}`)
    expect(salah).toEqual([])
  })

  it('no statement of the register is out of reach: each is met in a mission, or is further reading once one has been accepted', () => {
    const kandungan = Object.fromEntries(semuaMisi.map(({ id, m }) => [id, m]))
    const awal = newState()
    expect(lanjutTerbuka(awal, kandungan).size).toBe(0)
    const terbuka = lanjutTerbuka({ ...awal, done: Object.keys(kandungan) }, kandungan)
    const jumpa = new Set(semuaMisi.flatMap(({ m }) => [...m.a.bukti, ...m.b.bukti, ...m.ajar]))
    const profil = IMAM.flatMap((i) => [i, ...(i.bawah ?? [])])
    const lanjut = profil.flatMap((q) => q.lanjut ?? [])
    expect(Object.keys(BUKTI).filter((k) => !jumpa.has(k) && !(lanjut.includes(k) && terbuka.has(kodOf(k))))).toEqual([])
    // Extra reading is never asked about: nothing in it is also a lesson.
    expect(lanjut.filter((k) => jumpa.has(k))).toEqual([])
  })
})

describe('misi: teks', () => {
  const daun = (t: unknown, kunci = ''): string[] => (typeof t === 'string' ? [kunci] : Array.isArray(t) ? t.map((_, i) => `${kunci}[${i}]`) : Object.entries(t as Teks).flatMap(([k, v]) => daun(v, kunci ? `${kunci}.${k}` : k)))
  const nama = [...new Set(readdirSync(new URL('../src/content/misi/', import.meta.url)).map((f) => f.split('.')[0]))]

  it('the same words in three languages, none of them empty', () => {
    const salah: string[] = []
    for (const f of nama) {
      const [ms, ...lain] = BAHASA.map((b) => baca(`${f}.${b}`))
      const asal = new Set(daun(ms))
      lain.forEach((t, i) => {
        const ada = new Set(daun(t))
        for (const k of asal) if (!ada.has(k)) salah.push(`${f}.${BAHASA[i + 1]} lacks ${k}`)
        for (const k of ada) if (!asal.has(k)) salah.push(`${f}.${BAHASA[i + 1]} has more: ${k}`)
      })
      for (const b of BAHASA) {
        const t = baca(`${f}.${b}`)
        const kosong = (v: unknown, k: string): void => {
          if (typeof v === 'string') {
            if (!v.trim()) salah.push(`${f}.${b}: ${k} is empty`)
            if (/[A-Za-z]{3}/.test(v.replace(/\{\{\w+\}\}/g, '')) && b === 'ar' && !/Enter|Esc|RAWI/.test(v)) salah.push(`${f}.ar: Latin letters in ${k}: ${v.slice(0, 40)}`)
            if (/[\u0600-\u06ff]/.test(v) && b !== 'ar') salah.push(`${f}.${b}: Arabic letters in ${k}`)
            if (/['"]/.test(v)) salah.push(`${f}.${b}: straight quote in ${k}: ${v.slice(0, 50)}`)
            // Names as the owner spells them: "bin" in Malay, "ibn" in English.
            if (b === 'ms' ? /\bibn\b/.test(v) : b === 'en' && /\bbin\b/.test(v)) salah.push(`${f}.${b}: ${b === 'ms' ? 'ibn' : 'bin'} in ${k}: ${v.slice(0, 60)}`)
          } else Object.entries((v ?? {}) as object).forEach(([q, w]) => kosong(w, `${k}.${q}`))
        }
        kosong(t, f)
        // The same blanks to fill in.
        const isi = (v: unknown): string[] => (typeof v === 'string' ? [...v.matchAll(/\{\{(\w+)\}\}/g)].map((q) => q[1]).sort() : [])
        for (const k of asal) {
          const jalan = k.replace(/\[(\d+)\]/g, '.$1')
          if (isi(ambil(t, jalan)).join() !== isi(ambil(ms, jalan)).join()) salah.push(`${f}.${b}: ${k} has other blanks`)
        }
      }
    }
    expect(salah).toEqual([])
  })

  it('every line the missions, the tables and the games call for is there', () => {
    const salah: string[] = []
    for (const b of BAHASA) {
      const umum = baca(`umum.${b}`)
      const dunia = JSON.parse(readFileSync(new URL(`../src/i18n/${b}.json`, import.meta.url), 'utf8')) as Teks
      for (const { kota, id, m } of semuaMisi) {
        const t = baca(`${kota}.${b}`)
        const perlu = (k: string) => {
          const v = ambil(t, k)
          // A line or a list of lines: a branch of the tree under that name is a clash of names.
          if (!v || (Array.isArray(v) ? !v.length : typeof v !== 'string')) salah.push(`${b} ${k}`)
          return v
        }
        const senarai = (k: string): string[] => {
          const v = perlu(k)
          return Array.isArray(v) ? (v as string[]) : v ? [v as string] : []
        }
        perlu(`${id}.tajuk`)
        for (const l of ['a', 'b'] as const) {
          for (const k of ['arah', 'soal', 'kata', 'siap', 'nota.tajuk', 'nota.isi']) perlu(`${id}.${l}.${k}`)
          perlu(`orang.${m[l].siapa}`)
          perlu(`tempat.${m[l].siapa}`)
          perlu(`salam.${m[l].siapa}`)
        }
        if (m.b.iring) perlu(`${id}.b.tiba`)
        perlu(`${id}.b.awal`)
        for (const k of ['kata', 'siap']) perlu(`${id}.bantu.${k}`)
        if (m.bantu.di) for (const k of ['bantu.arah2', 'bantu.kedai']) perlu(`${id}.${k}`)
        for (const q of ['orang', 'tempat', 'salam']) perlu(`${q}.${GURU[kota]}`)
        for (const l of ['a', 'b', 'bantu'] as const) {
          const n = m[l].peringkat.length
          for (const k of ['buat', 'pet', 'antara']) if (senarai(`${id}.${l}.${k}`).length !== n) salah.push(`${b} ${id}.${l}.${k}: not one for each of ${n} tables`)
        }
        for (const { l, i, p } of peringkatOf(m))
          for (const q of dinamakan(p)) {
            const asas = /^(.*?)-?(\d*)$/.exec(q)![1]
            if (![q, asas].some((k) => ambil(t, `benda.${k}`) || ambil(umum, `benda.${k}`))) salah.push(`${b} ${id}.${l}.${i}: thing without a name: ${q}`)
          }
        perlu(`${id}.ajar.isi`)
        for (const k of ['kata', 'petunjuk', 'hasil', '1.tajuk', '1.arah', '2.tajuk', '2.arah']) perlu(`${id}.t.${k}`)
        for (const { n, b: q } of bahagianOf(m)) {
          const akar = `${id}.t.${n}.${q.id}`
          const label = (k: string, jenis: string) => {
            const v = ambil(t, `${akar}.${jenis}.${k}`) ?? ambil(t, `${akar}.kad.${k}`) ?? (BUKTI[k] ? ambil(umum, `bukti.${k}`) : undefined) ?? ambil(umum, `nama.${k}`) ?? ambil(dunia, `world.cities.${k}`)
            if (typeof v !== 'string' || !v) salah.push(`${b} ${akar}: card without words: ${k}`)
          }
          if (q.jenis === 'isi') {
            q.jubin.forEach((k) => label(k, 'kad'))
            const ruang = senarai(`${akar}.ayat`).join(' ').match(/\[(\w+)\]/g) ?? []
            if ([...ruang].sort().join() !== Object.keys(q.ruang).map((r) => `[${r}]`).sort().join()) salah.push(`${b} ${akar}: gaps ${ruang.join()} are not ${Object.keys(q.ruang).join()}`)
          } else if (q.jenis === 'garis')
            for (const s of q.teks) {
              const f = senarai(`${akar}.${s.id}.teks`)
              if (f.length !== s.frasa) salah.push(`${b} ${akar}.${s.id}: ${f.length} phrases, not ${s.frasa}`)
            }
          else if (q.jenis === 'halaman') [...q.tajuk, ...q.isi].forEach((k) => label(k, 'kad'))
          else {
            q.kad.forEach((k) => label(k, 'kad'))
            if ('bekas' in q) q.bekas.forEach((k) => label(k, 'bekas'))
          }
        }
      }
      for (const k of Object.keys(BUKTI)) if (!ambil(umum, `bukti.${k}`)) salah.push(`${b} bukti.${k}`)
      for (const i of IMAM) for (const k of [i.id, ...(i.bawah ?? []).map((q) => q.id)]) if (!ambil(umum, `nama.${k}`)) salah.push(`${b} nama.${k}`)
    }
    expect(salah).toEqual([])
  })

  it('names are written on the table as they are in the Arabic words', () => {
    const ar = baca('umum.ar').nama as Teks
    for (const [k, v] of Object.entries(TULISAN)) expect([k, ar[k]]).toEqual([k, v])
  })

  it('every shared word the screens ask for exists', () => {
    const umum = baca('umum.ms')
    const kod = ['src/ui/world/misi', 'src/ui/world', 'src/world/misi'].flatMap((d) => readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8')))
    const salah = new Set<string>()
    for (const q of kod) for (const [, k] of q.matchAll(/['"`](ui\.[A-Za-z0-9.]+)['"`]/g)) if (ambil(umum, k) === undefined) salah.add(k)
    for (const q of kod) for (const [, k] of q.matchAll(/`(ui\.[A-Za-z0-9.]+)\.\$\{/g)) if (typeof ambil(umum, k) !== 'object') salah.add(`${k}.*`)
    expect([...salah]).toEqual([])
  })
})

describe('misi: orang', () => {
  const bandar = new Map<PlaceId, City | null>()
  beforeAll(async () => {
    buildHouses()
    for (const c of PLACE_IDS) bandar.set(c, await enter(c))
  })

  it.each(KOTA)('%s: whoever the missions send one to is there, on free ground', async (c) => {
    const city = await enter(c)
    const ada = penduduk(city)
    const salah: string[] = []
    const perlu = new Set([GURU[c], ...Object.values(KANDUNGAN[c]!).flatMap((m) => [m.a.siapa, m.b.siapa, ...(m.bantu.di ? [m.bantu.di] : [])])])
    for (const id of perlu) if (!ada.some((o) => o.id === id)) salah.push(`${id} is nowhere`)
    for (const o of ada) if (!perlu.has(o.id) && !sejarahOrang(o.id).length) salah.push(`${o.id} has nothing to do`)
    for (const o of ada) if (!o.duduk && !standsFree(o.x, o.z, 0.42)) salah.push(`${o.id} stands in something at ${o.x.toFixed(1)},${o.z.toFixed(1)}`)
    // Nobody has to squeeze between them and a wall or a book case to talk to them.
    for (const o of ada) if (!o.duduk) for (const d of [1.2, 1.7]) if (!standsFree(o.x + Math.sin(o.face) * d, o.z + Math.cos(o.face) * d, 0.42)) salah.push(`${o.id} has no room ${d} m in front (${o.x.toFixed(1)},${o.z.toFixed(1)} facing ${o.face.toFixed(2)})`)
    // And the town's people keep clear of them.
    buildCrowd({ ...(city ? cityCrowd(city) : madinahCrowd()), misi: () => orangMisi(city) })
    const kami = new Set(ada.map((o) => `${o.x},${o.z}`))
    for (const p of CROWD.people) {
      if (kami.has(`${p.pos.x},${p.pos.z}`)) continue
      for (const o of ada) if (Math.hypot(p.pos.x - o.x, p.pos.z - o.z) < 0.75) salah.push(`${o.id} has ${p.model} (${p.clip}) on top at ${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)}`)
      for (const o of ada) for (const q of o.perabot) if (q.y < 0.2 && q.m !== 'kusyen' && Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < 0.6) salah.push(`${p.model} stands in the ${q.m} of ${o.id}`)
      for (const { id, perabot: q } of rehal(city)) if (Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < 0.75) salah.push(`${p.model} (${p.clip}) stands at the stand of ${id}`)
    }
    expect(salah).toEqual([])
  })

  it('the histories: forty-eight, each once, with its words, sources and a stand one can read at', async () => {
    expect(SEJARAH.map((s) => s.id)).toEqual(Array.from({ length: 48 }, (_, i) => `H${String(i + 1).padStart(2, '0')}`))
    const teks = BAHASA.map((b) => baca(`sejarah.${b}`))
    const salah: string[] = []
    for (const s of SEJARAH) {
      teks.forEach((t, i) => {
        if (typeof ambil(t, `sejarah.${s.id}.tajuk`) !== 'string') salah.push(`${BAHASA[i]} ${s.id}.tajuk`)
        const isi = ambil(t, `sejarah.${s.id}.isi`) as string[]
        if (!Array.isArray(isi) || isi.length !== s.isi.length || isi.some((q) => q.length < 20)) salah.push(`${BAHASA[i]} ${s.id}.isi`)
      })
      for (const q of s.isi.flatMap((p) => p.sumber)) {
        const r = rujukanSejarah(q)
        if (!/^https:/.test(r.url ?? '')) salah.push(`${s.id}: no link for ${q}`)
        for (const [i, t] of teks.entries()) if (!String(ambil(t, `sumber.${r.kunci}`) ?? '').includes(r.no ? '{{no}}' : '')) salah.push(`${BAHASA[i]} ${s.id}: source ${q}`)
      }
      // A hadith label only for the two Sahihs, and never for a historian.
      for (const p of s.isi) if ((p.jenis === 'hadis' && p.sumber.some((q) => q.startsWith('S'))) || (p.jenis === 'sejarah' && p.sumber.some((q) => !q.startsWith('S')))) salah.push(`${s.id}: ${p.jenis} from ${p.sumber}`)
    }
    for (const [c, city] of bandar) {
      const mahu = SEJARAH.filter((s) => s.kota === c).map((s) => s.id)
      await enter(c)
      expect(rehal(city).map((r) => r.id).sort()).toEqual(mahu.sort())
      for (const { id, perabot: q } of rehal(city)) {
        if (!standsFree(q.x, q.z, 0.4)) salah.push(`${id} stands in something at ${q.x.toFixed(1)},${q.z.toFixed(1)}`)
        if (forbidden(q.x, q.z)) salah.push(`${id} stands where no stand may be`)
        if (!standsFree(q.x + Math.sin(q.turn) * 0.95, q.z + Math.cos(q.turn) * 0.95, 0.35)) salah.push(`${id} has no room for its reader`)
      }
      for (const s of SEJARAH) if (s.kota === c && s.siapa && !penduduk(city).some((o) => o.id === s.siapa)) salah.push(`${s.id}: ${s.siapa} is not in ${c}`)
    }
    expect(salah).toEqual([])
  })
})

describe('misi: jalan kaki', () => {
  // Every solid counted (walls, shut doors, benches, stands, people who stay): on foot from where one arrives.
  it.each(PLACE_IDS.filter((k) => k !== 'madinah').map((k) => [k]))('%s: everyone, every history and the gate can be walked to', async (kota) => {
    const city = (await enter(kota))!
    buildCrowd(cityCrowd(city))
    usePlace.setState({ place: kota, city } as never)
    const G = 0.35
    const { x: ox, z: oz } = city.here.spawn
    const bebas = new Map<number, boolean>()
    const kunci = (i: number, j: number) => (i + 2000) * 4000 + j + 2000
    const boleh = (i: number, j: number) => {
      const k = kunci(i, j)
      let b = bebas.get(k)
      if (b === undefined) {
        const [x, z] = [ox + i * G, oz + j * G]
        const q = { x, z }
        city.here.keep(q)
        bebas.set(k, (b = Math.hypot(q.x - x, q.z - z) < 0.01 && standsFree(x, z, 0.3)))
      }
      return b
    }
    const sampai = new Set<number>([kunci(0, 0)])
    const giliran: [number, number][] = [[0, 0]]
    while (giliran.length) {
      const [i, j] = giliran.pop()!
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = kunci(i + a, j + b)
        if (sampai.has(k) || !boleh(i + a, j + b)) continue
        sampai.add(k)
        giliran.push([i + a, j + b])
      }
    }
    const jarak = (x: number, z: number) => {
      const [ci, cj] = [Math.round((x - ox) / G), Math.round((z - oz) / G)]
      let d = Infinity
      for (let i = ci - 12; i <= ci + 12; i++) for (let j = cj - 12; j <= cj + 12; j++) if (sampai.has(kunci(i, j))) d = Math.min(d, Math.hypot(ox + i * G - x, oz + j * G - z))
      return d
    }
    const jauh: string[] = []
    const mesti = (nama: string, x: number, z: number, had: number) => jarak(x, z) > had && jauh.push(`${nama} ${x.toFixed(1)},${z.toFixed(1)}: ${jarak(x, z).toFixed(1)} m`)
    for (const o of penduduk(city)) mesti(o.id, o.x, o.z, 1.6)
    for (const { id, perabot: q } of rehal(city)) mesti(id, q.x + Math.sin(q.turn) * 0.95, q.z + Math.cos(q.turn) * 0.95, 0.5)
    mesti('gate', city.gate.x, city.gate.z, 2)
    for (const p of city.data.places) for (const [n, m] of Object.entries(p.markers)) if (n === 'entrance' || n === 'visit') mesti(`${p.id} ${n}`, m[0], m[2], 1.5)
    expect(jauh).toEqual([])
    expect(sampai.size * G * G).toBeGreaterThan(5000)
  }, 60000)
})

describe('misi: berjalan bersama tetamu', () => {
  const seiring = semuaMisi.filter(({ m }) => m.b.iring)
  it.each(seiring.map((q) => [q.id, q] as const))('%s: the guest is led to the door, waits when left behind, and goes on after a reload', async (_id, { kota, id, m }) => {
    const city = await enter(kota)
    buildCrowd(cityCrowd(city))
    usePlace.setState({ place: kota, city } as never)
    useKandungan.setState({ kota, misi: KANDUNGAN[kota]! })
    useMisi.setState({ status: 'local', state: { ...newState(), city: kota }, panel: null, iring: null })
    const l = laluan(city)!
    expect(l.misi).toBe(id)
    let p = ORANG.get(l.orang.id)!
    const DT = 1 / 30
    const dekat = () => playerPosition.set(p.pos.x + 1, p.pos.y, p.pos.z + 1)
    // Not asked yet: they stand where they wait, and stay there.
    dekat()
    for (let i = 0; i < 60; i++) gerakIring(DT)
    expect([p.pos.x, p.pos.z]).toEqual(m.b.iring!.jalan[0])
    mulaIring(id)
    let masa = 0
    const jalan = (henti: () => boolean) => {
      for (; masa < 240 && !henti(); masa += DT) {
        dekat()
        gerakIring(DT)
        expect(standsFree(p.pos.x, p.pos.z, 0.15), `${id}: ${p.pos.x.toFixed(1)}, ${p.pos.z.toFixed(1)}`).toBe(true)
      }
    }
    jalan(() => useMisi.getState().state.draft[`${id}.iring`] === 2)
    // The traveller goes off: the guest stops, and says so.
    playerPosition.set(p.pos.x + 30, 0, p.pos.z)
    gerakIring(DT)
    const [x, z] = [p.pos.x, p.pos.z]
    for (let i = 0; i < 90; i++) gerakIring(DT)
    expect(useMisi.getState().iring?.tunggu).toBe(true)
    expect(Math.hypot(p.pos.x - x, p.pos.z - z)).toBeLessThan(0.3)
    // Saved and read again: on from the last point passed.
    useMisi.setState({ state: fromSaved(JSON.parse(JSON.stringify(toSaved(useMisi.getState().state)))), iring: null })
    buildCrowd(cityCrowd(city))
    p = ORANG.get(l.orang.id)!
    gerakIring(DT)
    expect([p.pos.x, p.pos.z]).toEqual(l.titik[2])
    jalan(() => sampai(useMisi.getState().state, l))
    expect(sampai(useMisi.getState().state, l), `${id} took over ${masa.toFixed(0)} s`).toBe(true)
    expect(masa).toBeLessThan(90)
    const rumah = l.titik.at(-1)!
    expect(Math.hypot(p.pos.x - rumah[0], p.pos.z - rumah[1])).toBeLessThan(0.4)
    expect(m.b.iring!.tanda.every((i) => i > 0 && i < l.titik.length - 1)).toBe(true)
  })
})

describe('misi: lengkap', () => {
  it('twenty-one missions, forty-two games', () => {
    if (KOTA.length < JOURNEY.length) return
    expect(semuaMisi.map((q) => q.id)).toEqual(MISSIONS)
    expect(semuaMisi.flatMap((q) => q.m.tasmi).length).toBe(42)
  })
})
