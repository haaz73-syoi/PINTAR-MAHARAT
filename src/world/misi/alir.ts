import type { PlaceId } from '../kota/kota'
import { kodOf } from './bukti'
import type { Misi } from './jenis'
import { active, has, missionIn, missionsOf, type MisiState, type Step } from './keadaan'

/*
 * What comes next, and what each person has to say to it: plain rules over the journey's state and the
 * city's missions. The HUD, the compass, the maps and the people all read the same answer.
 */
export const GURU: Record<PlaceId, string> = { madinah: 'T_MD', kufah: 'T_KF', makkah: 'T_MK', basrah: 'T_BS', damsyik: 'T_DS', fustat: 'T_FS', baghdad: 'T_BG' }

/** The teacher's request, once taken on: the order fetched from its stall. */
export interface Pesanan {
  terima?: boolean
  beli?: boolean
}
export const pesanan = (s: MisiState, misi: string): Pesanan => (s.draft[`${misi}.pesan`] as Pesanan | undefined) ?? {}

export interface Hala {
  misi: string
  langkah: Step
  /** Whom to see. */
  siapa: string
  /** An order is to be fetched, or brought back. */
  pesan?: 'ambil' | 'serah'
}

/** The next thing to do in a city, or null when all three missions are done. */
export function hala(s: MisiState, kandungan: Record<string, Misi>, kota: PlaceId): Hala | null {
  const id = missionIn(s, kota)
  const m = id ? kandungan[id] : null
  if (!id || !m) return null
  const guru = GURU[kota]
  if (!has(s, id, 'a')) return { misi: id, langkah: 'a', siapa: m.a.siapa }
  if (!has(s, id, 'b')) return { misi: id, langkah: 'b', siapa: m.b.siapa }
  if (!has(s, id, 'bantu')) {
    const p = pesanan(s, id)
    if (m.bantu.di && p.terima) return { misi: id, langkah: 'bantu', siapa: p.beli ? guru : m.bantu.di, pesan: p.beli ? 'serah' : 'ambil' }
    return { misi: id, langkah: 'bantu', siapa: guru }
  }
  return { misi: id, langkah: !has(s, id, 'ajar') ? 'ajar' : !has(s, id, '1') ? '1' : '2', siapa: guru }
}

export interface Topik {
  misi: string
  langkah: 'a' | 'b' | 'bantu'
  siap: boolean
}
/** What a resident can be asked: what they keep for the missions (at any time), and an order that waits at their stall. */
export function topik(s: MisiState, kandungan: Record<string, Misi>, kota: PlaceId, siapa: string): Topik[] {
  const out: Topik[] = []
  for (const id of missionsOf(kota)) {
    const m = kandungan[id]
    if (!m) continue
    for (const l of ['a', 'b'] as const) if (m[l].siapa === siapa) out.push({ misi: id, langkah: l, siap: has(s, id, l) })
    if (m.bantu.di === siapa && active(s, id) && !has(s, id, 'bantu')) {
      const p = pesanan(s, id)
      if (p.terima && !p.beli) out.push({ misi: id, langkah: 'bantu', siap: false })
    }
  }
  // What is under way first, then what may be asked early, then what is known already.
  const kini = missionIn(s, kota)
  const urut = (t: Topik) => (t.siap ? 2 : t.misi === kini ? 0 : 1)
  return out.sort((a, b) => urut(a) - urut(b))
}

/** Why the teacher cannot do a thing yet: the step that is missing. */
export function belum(s: MisiState, misi: string, mahu: Step): Step | null {
  const urutan: Step[] = ['a', 'b', 'bantu', 'ajar', '1', '2']
  return urutan.slice(0, urutan.indexOf(mahu)).find((l) => !has(s, misi, l)) ?? null
}

/** Statements the traveller has met: found, or gone through with a teacher. */
export function buktiAda(s: MisiState, kandungan: Record<string, Misi>): Set<string> {
  const out = new Set<string>()
  for (const [id, m] of Object.entries(kandungan)) {
    if (has(s, id, 'a')) m.a.bukti.forEach((b) => out.add(b))
    if (has(s, id, 'b')) m.b.bukti.forEach((b) => out.add(b))
    if (has(s, id, 'ajar')) m.ajar.forEach((b) => out.add(b))
  }
  return out
}

/** Whose further reading is open: those a teacher has taught about in a mission since accepted (codes as in the register). */
export function lanjutTerbuka(s: MisiState, kandungan: Record<string, Misi>): Set<string> {
  return new Set(s.done.flatMap((id) => (kandungan[id]?.ajar ?? []).map(kodOf)))
}
