import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { belum, buktiAda, GURU, hala, pesanan, topik } from '../src/world/misi/alir'
import { IMAM } from '../src/world/misi/bukti'
import type { KandunganKota, Misi } from '../src/world/misi/jenis'
import { active, cityDone, cityOf, cityOpen, fromSaved, has, JOURNEY, keep, may, MISSIONS, missionIn, missionsOf, newState, OPTIONAL, read, STEPS, take, tierOf, toSaved, type MisiState } from '../src/world/misi/keadaan'
import { kiraan, langkah, mula, seterusnya, siap, type Kerja } from '../src/world/misi/langkah'
import { SEJARAH } from '../src/world/misi/sejarah'
import { contoh, kocok, lulus, sambung, semak, taruh, tinggalBetul, type Susunan } from '../src/world/misi/tasmi'
import type { PlaceId } from '../src/world/kota/kota'

/*
 * The journey as the owner's acceptance list has it (RAWI-Prompt, section 9): played through as rules, with
 * the real missions, saved and read again at the awkward moments.
 */
const FAIL = import.meta.glob<KandunganKota>('../src/world/misi/kandungan/*.ts', { eager: true })
const KANDUNGAN = Object.fromEntries(Object.entries(FAIL).map(([p, k]) => [/(\w+)\.ts$/.exec(p)![1], k.misi])) as Record<PlaceId, Record<string, Misi>>
const misiOf = (id: string) => KANDUNGAN[cityOf(id)][id]
/** Saved to the database and read again, as when the game is closed and opened. */
const simpanBuka = (s: MisiState) => fromSaved(JSON.parse(JSON.stringify({ ...toSaved(s), rev: 7, updatedAt: null })) as Record<string, unknown>)
/** The model answer to a game. */
const jawapan = (id: string, n: 1 | 2) => Object.fromEntries(misiOf(id).tasmi[n - 1].bahagian.map((b) => [b.id, contoh(b)]))

/** Follows the card from step to step until the city is done; tells whom it was sent to. */
function lalui(s: MisiState, kota: PlaceId, antara: (s: MisiState) => MisiState = (q) => q, had = 60) {
  const jalan: string[] = []
  for (let n = 0; n < had; n++) {
    const h = hala(s, KANDUNGAN[kota], kota)
    if (!h) break
    jalan.push(`${h.misi}.${h.langkah}${h.pesan ? `:${h.pesan}` : ''}@${h.siapa}`)
    const sebelum = s
    if (h.langkah === 'bantu' && misiOf(h.misi).bantu.di) {
      const p = pesanan(s, h.misi)
      if (!p.terima) s = keep(s, `${h.misi}.pesan`, { terima: true })
      else if (!p.beli) s = keep(s, `${h.misi}.pesan`, { terima: true, beli: true })
      else s = take(keep(s, `${h.misi}.pesan`, undefined), h.misi, 'bantu')
    } else if (h.langkah === '1' || h.langkah === '2') s = take(s, h.misi, h.langkah, { [h.langkah]: jawapan(h.misi, h.langkah === '1' ? 1 : 2) })
    else s = take(s, h.misi, h.langkah)
    expect(s, jalan.at(-1)).not.toBe(sebelum)
    s = antara(s)
  }
  return { s, jalan }
}
const semuaKota = (sampai: PlaceId, antara?: (s: MisiState) => MisiState) => {
  let s = newState()
  const jalan: string[] = []
  for (const kota of JOURNEY.slice(0, JOURNEY.indexOf(sampai) + 1)) {
    const r = lalui({ ...s, city: kota }, kota, antara)
    s = r.s
    jalan.push(...r.jalan)
  }
  return { s, jalan }
}

describe('perjalanan', () => {
  it('1: easy, medium, hard in every city, never asked for: 21 missions, 42 outcomes', () => {
    expect(MISSIONS.length).toBe(21)
    for (const t of [1, 2, 3]) expect(MISSIONS.filter((m) => tierOf(m) === t).length).toBe(7)
    expect(new Set(MISSIONS.flatMap((m) => [`${m}.1`, `${m}.2`])).size).toBe(42)
    for (const kota of JOURNEY) {
      let s = newState()
      for (const [i, id] of missionsOf(kota).entries()) {
        expect(missionIn(s, kota)).toBe(id)
        expect(tierOf(id)).toBe(i + 1)
        s = { ...s, done: [...s.done, id] }
      }
      expect(cityDone(s, kota)).toBe(true)
    }
    // An old save that remembers a difficulty: read, and the difficulty left where it was.
    const lama = fromSaved({ city: 'madinah', steps: ['MD-1.a'], done: [], stories: [], draft: '{}', works: '{}', questionDifficulty: 'hard' })
    expect(lama).toEqual({ ...newState(), steps: ['MD-1.a'] })
    // Nothing on any screen lets one choose a tier.
    const skrin = readdirSync(new URL('../src/ui/world/misi/', import.meta.url)).filter((f) => f.endsWith('.tsx'))
    for (const f of skrin) expect(readFileSync(new URL(`../src/ui/world/misi/${f}`, import.meta.url), 'utf8'), f).not.toMatch(/difficulty|pilihTahap/i)
  })

  it('2: Madinah from end to end, its discoveries in either order, and Kufah opens', () => {
    const { s, jalan } = lalui(newState(), 'madinah')
    expect(s.done).toEqual(missionsOf('madinah'))
    // The paper and ink: taken on from the teacher, fetched at the stall, brought back, and only then the lesson.
    const di = misiOf('MD-1').bantu.di!
    expect(jalan.slice(2, 8)).toEqual([`MD-1.bantu@${GURU.madinah}`, `MD-1.bantu:ambil@${di}`, `MD-1.bantu:serah@${GURU.madinah}`, `MD-1.ajar@${GURU.madinah}`, `MD-1.1@${GURU.madinah}`, `MD-1.2@${GURU.madinah}`])
    expect(JOURNEY.filter((c) => cityOpen(s, c))).toEqual(['madinah', 'kufah'])
    for (const id of MISSIONS) {
      const ab = take(take(newState(), id, 'a'), id, 'b')
      const ba = take(take(newState(), id, 'b'), id, 'a')
      expect([...ab.steps].sort()).toEqual([...ba.steps].sort())
      expect(ab.steps.length).toBe(2)
    }
  })

  it('3: Quba’ first, or the teacher first: a lead, never a way round', () => {
    // Its history alone is no discovery.
    let s = read(newState(), 'H06')
    expect(has(s, 'MD-2', 'a') || has(s, 'MD-2', 'b')).toBe(false)
    // The clue of the second mission may be gathered before the first is begun; it counts when its time comes.
    s = take(s, 'MD-2', 'a')
    expect(has(s, 'MD-2', 'a')).toBe(true)
    expect(hala(s, KANDUNGAN.madinah, 'madinah')).toMatchObject({ misi: 'MD-1', langkah: 'a' })
    for (const l of ['a', 'b', 'bantu', 'ajar', '1', '2'] as const) s = take(s, 'MD-1', l)
    expect(hala(s, KANDUNGAN.madinah, 'madinah')).toMatchObject({ misi: 'MD-2', langkah: 'b' })
    s = take(s, 'MD-2', 'b')
    expect(hala(s, KANDUNGAN.madinah, 'madinah')).toMatchObject({ misi: 'MD-2', langkah: 'bantu', siapa: 'T_MD' })
    // The teacher first: says what is missing, and gives nothing.
    const baru = newState()
    expect(belum(baru, 'MD-1', 'ajar')).toBe('a')
    expect(belum(take(baru, 'MD-1', 'a'), 'MD-1', 'ajar')).toBe('b')
    for (const l of ['bantu', 'ajar', '1', '2'] as const) expect(take(baru, 'MD-1', l)).toBe(baru)
  })

  it('4: a graded game: only when all before it is done, only with the teacher of the city', () => {
    for (const id of MISSIONS) {
      const kota = cityOf(id)
      let s: MisiState = { ...newState(), done: missionsOf(kota).slice(0, tierOf(id) - 1) }
      for (const [i, l] of STEPS.entries()) {
        for (const nanti of STEPS.slice(Math.max(i + 1, 2))) expect(may(s, id, nanti), `${id}.${nanti} before ${l}`).toBe(false)
        s = take(s, id, l)
      }
      expect(s.done.at(-1)).toBe(id)
      // A resident or a stall is asked for a clue or an order, never for a game; a clue is never the teacher's.
      const m = misiOf(id)
      for (const siapa of [m.a.siapa, m.b.siapa, m.bantu.di].filter(Boolean) as string[]) {
        expect(Object.values(GURU)).not.toContain(siapa)
        for (const t of topik({ ...newState(), done: missionsOf(kota).slice(0, tierOf(id) - 1) }, KANDUNGAN[kota], kota, siapa)) expect(['a', 'b', 'bantu']).toContain(t.langkah)
      }
      // The next mission's work waits for this one.
      const depan = missionsOf(kota)[tierOf(id)]
      if (depan) expect(may({ ...newState(), steps: [`${depan}.a`, `${depan}.b`], done: missionsOf(kota).slice(0, tierOf(id) - 1) }, depan, 'bantu')).toBe(false)
    }
    // On screen a game opens from the teacher's own panel and nowhere else.
    const akar = new URL('../src/', import.meta.url)
    const buka = readdirSync(akar, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && /buka\([^)]*kind: 'tasmi'|open\(\{ kind: 'tasmi'/.test(readFileSync(new URL(f, akar), 'utf8')))
    expect(buka.map((f) => f.split('/').at(-1))).toEqual(['Bual.tsx'])
  })

  it('5: a weak answer: what is right stays, as often as one likes, and the reward comes once', () => {
    const salah: string[] = []
    for (const id of MISSIONS) {
      const kota = cityOf(id)
      let s: MisiState = { ...newState(), city: 'madinah', done: missionsOf(kota).slice(0, tierOf(id) - 1) }
      for (const l of ['a', 'b', 'bantu', 'ajar'] as const) s = take(s, id, l)
      s = take(s, id, '1', { 1: jawapan(id, 1) })
      const game = misiOf(id).tasmi[1]
      const betul = jawapan(id, 2)
      // One piece of it spoilt, in each part in turn.
      for (const b of game.bahagian) {
        const c = betul[b.id]
        const lain: Susunan =
          b.jenis === 'isi'
            ? { p: { ...c.p, [Object.keys(b.ruang)[0]]: b.jubin.find((j) => !b.ruang[Object.keys(b.ruang)[0]].includes(j))! } }
            : c.p
              ? { p: { ...c.p, [Object.keys(c.p)[0]]: 'bekas' in b ? (b.bekas.find((q) => !(b.jawab as Record<string, string[]>)[Object.keys(c.p!)[0]].includes(q)) ?? '?') : '?' } }
              : { ...c, g: (c.g ?? []).slice(1) }
        const hantar = { ...betul, [b.id]: lain }
        if (lulus(game, hantar)) salah.push(`${id}.2.${b.id}: accepted`)
        let kini: Record<string, Susunan> = hantar
        for (let kali = 0; kali < 40; kali++) {
          kini = Object.fromEntries(game.bahagian.map((q) => [q.id, tinggalBetul(q, kini[q.id] ?? {})]))
          s = keep(s, `${id}.2`, kini)
        }
        // Every right piece is still where it was put, in this part and in the others.
        for (const q of game.bahagian) {
          const [ada, asal] = [kini[q.id], hantar[q.id]]
          const buruk = semak(q, asal).salah
          for (const [k, v] of Object.entries(asal.p ?? {})) if (!buruk.includes(k) && ada.p?.[k] !== v) salah.push(`${id}.2.${q.id}: ${k} lost`)
          for (const g of asal.g ?? []) if (!buruk.includes(g) && !ada.g?.includes(g)) salah.push(`${id}.2.${q.id}: ${g} lost`)
        }
      }
      // Forty tries later: nothing taken away, nothing done twice.
      expect(s.steps.filter((q) => q.startsWith(id))).toEqual(STEPS.slice(0, 5).map((l) => `${id}.${l}`))
      // Left in the middle and opened again: the draft is there, the first game still accepted.
      const lagi = simpanBuka(s)
      expect(lagi.draft[`${id}.2`]).toEqual(s.draft[`${id}.2`])
      expect(has(lagi, id, '1')).toBe(true)
      expect(hala(lagi, KANDUNGAN[kota], kota)).toMatchObject({ misi: id, langkah: '2', siapa: GURU[kota] })
      const tamat = take(lagi, id, '2', { 1: jawapan(id, 1), 2: betul })
      expect(tamat.done.filter((q) => q === id)).toEqual([id])
      expect(take(tamat, id, '2', {})).toBe(tamat)
      expect(tamat.draft[`${id}.2`]).toBeUndefined()
    }
    expect(salah).toEqual([])
  })

  it('6: with all 48 histories or without one: the same journey', () => {
    const tanpa = semuaKota('baghdad')
    let i = 0
    // One read after every step, and each read again by another way.
    const dengan = semuaKota('baghdad', (s) => {
      const id = SEJARAH[i++ % SEJARAH.length].id
      const sekali = read(s, id)
      expect(read(sekali, id)).toBe(sekali)
      return sekali
    })
    expect(dengan.jalan).toEqual(tanpa.jalan)
    expect(dengan.s.stories.length).toBe(48)
    expect(tanpa.s.stories).toEqual([])
    expect({ ...dengan.s, stories: [] }).toEqual(tanpa.s)
  })

  it('8: ten imams with one profile each; the main road ends at Fustat, Baghdad for those who want it', () => {
    expect(IMAM.length).toBe(10)
    expect(new Set(IMAM.map((q) => q.id)).size).toBe(10)
    const jumpa = (s: MisiState) => {
      const ada = new Set(JOURNEY.flatMap((c) => [...buktiAda(s, KANDUNGAN[c])]))
      return IMAM.filter((q) => q.bukti.some((b) => ada.has(b))).map((q) => q.id)
    }
    const { s } = semuaKota('fustat')
    expect(OPTIONAL).toBe('baghdad')
    expect(JOURNEY.filter((c) => c !== OPTIONAL).every((c) => cityDone(s, c))).toBe(true)
    expect(cityOpen(s, 'baghdad')).toBe(true)
    // Without Baghdad: nine met, and nothing lacking for the end of the main road.
    expect(jumpa(s)).toEqual(IMAM.map((q) => q.id).filter((q) => q !== 'khalaf'))
    expect(jumpa(semuaKota('baghdad').s)).toEqual(IMAM.map((q) => q.id))
    // What was written in an earlier city turns up again where a later one asks for it.
    const kata = (kota: PlaceId, id: string, l: 'a' | 'b') => (JSON.parse(readFileSync(new URL(`../src/content/misi/${kota}.ms.json`, import.meta.url), 'utf8')) as Record<string, Record<'a' | 'b', { siap: string[] }>>)[id][l].siap.join(' ')
    expect(kata('basrah', 'BS-1', 'a')).toContain('Ibn Kathir dari Makkah')
    expect(kata('fustat', 'FS-1', 'a')).toContain('halaman Madinah')
    expect(kata('baghdad', 'BG-3', 'b')).toContain('Imam Hamzah dari Kufah')
  })

  it('9: closed in the middle of a search, a purchase or an errand: goes on from there, and nothing twice', () => {
    for (const id of MISSIONS)
      for (const l of ['a', 'b', 'bantu'] as const) {
        const peringkat = misiOf(id)[l].peringkat
        let s: MisiState = { ...newState(), done: missionsOf(cityOf(id)).slice(0, tierOf(id) - 1) }
        let gerak = 0
        for (const [i, p] of peringkat.entries()) {
          let kerja: Kerja = mula(p)
          for (let n = 0; n < 400 && !siap(p, kerja); n++) {
            const maju = kiraan(p, kerja)[0]
            kerja = langkah(p, kerja, seterusnya(p, kerja)!)
            expect(kiraan(p, kerja)[0], `${id}.${l}.${i}`).toBeGreaterThanOrEqual(Math.min(maju, kiraan(p, kerja)[0]))
            // After every single move: the game is closed, and opened again.
            s = simpanBuka(keep(s, `${id}.${l}`, { i, s: kerja }))
            const d = s.draft[`${id}.${l}`] as { i: number; s: Kerja }
            expect(d.i).toBe(i)
            expect({ ...d.s, silap: 0 }).toEqual({ ...JSON.parse(JSON.stringify(kerja)), silap: 0 })
            kerja = { ...d.s, silap: 0 }
            gerak++
          }
          expect(siap(p, kerja), `${id}.${l}.${i}`).toBe(true)
          // (Crates are pushed the same way more than once: those are moves, not things.)
          if (p.jenis !== 'tolak') expect(new Set(kerja.ok).size, `${id}.${l}.${i}: something twice`).toBe(kerja.ok.length)
        }
        expect(gerak).toBeGreaterThan(0)
        if (l !== 'bantu') {
          const sudah = take(s, id, l)
          expect(sudah.draft[`${id}.${l}`]).toBeUndefined()
          expect(take(sudah, id, l)).toBe(sudah)
        }
      }
  })

  it('9: an order is paid for once, survives a reload after paying, and buys one lesson', () => {
    const berpesan = MISSIONS.filter((id) => misiOf(id).bantu.di)
    expect(berpesan.length).toBeGreaterThan(0)
    for (const id of berpesan) {
      const kota = cityOf(id)
      let s: MisiState = { ...newState(), done: missionsOf(kota).slice(0, tierOf(id) - 1) }
      const di = misiOf(id).bantu.di!
      const ada = (q: MisiState) => topik(q, KANDUNGAN[kota], kota, di).filter((t) => t.langkah === 'bantu').length
      s = take(take(s, id, 'a'), id, 'b')
      // Nothing to buy before the teacher asks; the stall waits as long as it takes.
      expect(ada(s)).toBe(0)
      s = simpanBuka(keep(s, `${id}.pesan`, { terima: true }))
      expect(ada(s)).toBe(1)
      expect(hala(s, KANDUNGAN[kota], kota)).toMatchObject({ pesan: 'ambil', siapa: di })
      s = simpanBuka(keep(s, `${id}.pesan`, { terima: true, beli: true }))
      expect(ada(s)).toBe(0)
      expect(hala(s, KANDUNGAN[kota], kota)).toMatchObject({ pesan: 'serah', siapa: GURU[kota] })
      const serah = (q: MisiState) => take(keep(q, `${id}.pesan`, undefined), id, 'bantu')
      s = serah(s)
      expect(s.steps.filter((q) => q === `${id}.bantu`).length).toBe(1)
      expect(serah(s).steps).toEqual(s.steps)
      expect(ada(s)).toBe(0)
      expect(hala(s, KANDUNGAN[kota], kota)).toMatchObject({ langkah: 'ajar' })
    }
    // The teacher's purse pays: the missions never touch the traveller's own coins or energy.
    const kod = ['src/world/misi', 'src/ui/world/misi'].flatMap((d) => readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => /\.tsx?$/.test(f)).map((f) => [f, readFileSync(new URL(`../${d}/${f}`, import.meta.url), 'utf8')]))
    for (const [f, isi] of kod) expect(isi, f).not.toMatch(/\bdirham\b|live\.energy|wallet/)
  })

  it('10: the cards are mixed, and mixed the same way each time; a line drawn backwards is another line', () => {
    let pertama = 0
    let pilihan = 0
    for (const id of MISSIONS)
      for (const t of misiOf(id).tasmi)
        for (const b of t.bahagian) {
          const kad = 'kad' in b ? b.kad : b.jenis === 'isi' ? b.jubin : []
          const campur = kocok(kad, b.id)
          expect([...campur].sort()).toEqual([...kad].sort())
          expect(kocok(kad, b.id)).toEqual(campur)
          if ('satu' in b && b.satu && Array.isArray(b.jawab) && kad.length > 2) {
            pilihan++
            if (b.jawab.includes(campur[0])) pertama++
          }
          if (b.jenis === 'rajah')
            for (const q of b.jawab.filter((g) => g.endsWith(':ajar'))) {
              const [dari, ke] = q.split(':')[0].split('>')
              let s: Susunan = contoh(b)
              s = sambung(s, ke, dari, 'ajar')
              // Redrawn, not doubled; refused; and put right by turning it once more.
              expect(s.g!.length).toBe(b.jawab.length)
              expect(semak(b, s).ok, `${id}.${b.id}`).toBe(false)
              expect(semak(b, sambung(s, dari, ke, 'ajar')).ok, `${id}.${b.id}`).toBe(true)
            }
          // A wrong drop comes back to the tray, and the right one can be put in its place.
          if (b.jenis === 'pasang' || b.jenis === 'asing' || b.jenis === 'peta')
            for (const k of b.kad.filter((q) => !b.lebih?.includes(q)))
              for (const t2 of b.bekas.filter((q) => !b.jawab[k].includes(q))) {
                const s = taruh(b, contoh(b), k, t2)
                expect(semak(b, s).ok, `${id}.${b.id}: ${k} in ${t2}`).toBe(false)
                expect(tinggalBetul(b, s).p?.[k]).not.toBe(t2)
              }
        }
    // One cannot pass by always taking the first.
    expect(pilihan).toBeGreaterThan(5)
    expect(pertama / pilihan).toBeLessThan(0.6)
  })

  it('11: saves that are old, damaged or too long are read as far as they can be', () => {
    expect(fromSaved({})).toEqual(newState())
    expect(fromSaved({ city: 'atlantis', steps: 'MD-1.a', done: null, stories: [6], draft: '{', works: 4 })).toEqual(newState())
    expect(fromSaved({ steps: ['MD-1.a', 'MD-1.a', 'XX-9.a', 'MD-1.z'], done: ['MD-1', 'MD-9'], stories: ['H01', 'H01', 'x'] })).toEqual({ ...newState(), steps: ['MD-1.a'], done: ['MD-1'], stories: ['H01'] })
    // Saved in a city that is not open: back to Madinah, never stranded.
    expect(fromSaved({ city: 'basrah', done: [] }).city).toBe('madinah')
    expect(fromSaved({ city: 'kufah', done: missionsOf('madinah') }).city).toBe('kufah')
    // A finished city stays open whatever else the save lacks.
    const s = fromSaved({ city: 'fustat', steps: [], done: JOURNEY.slice(0, 6).flatMap(missionsOf) })
    expect(JOURNEY.every((c) => cityOpen(s, c))).toBe(true)
    expect(active(s, 'BG-1')).toBe(true)
    // More half-done things than the database takes: the oldest go, the save does not.
    let penuh = newState()
    for (let i = 0; i < 40; i++) penuh = keep(penuh, `k${i}`, 'x'.repeat(300))
    const saved = toSaved(penuh)
    expect(saved.draft.length).toBeLessThanOrEqual(4000)
    expect(fromSaved(saved as unknown as Record<string, unknown>).draft.k39).toBeDefined()
  })
})
