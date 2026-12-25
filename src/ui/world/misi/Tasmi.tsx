/*
 * Tasmi' with the teacher: two linked games on one table of parchment. A card is chosen by a tap and then
 * its place, or dragged with a mouse, or both with the keyboard; nothing is judged until it is handed in.
 * What was right stays; what was not is marked, with the mission's own hint, never the answer.
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as PE, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlace } from '../../../app/place'
import { tap } from '../../../audio/mixer'
import { GURU } from '../../../world/misi/alir'
import { BUKTI } from '../../../world/misi/bukti'
import type { Asing, Bahagian, Garis, Halaman, Hubungan, IsiRuang, Permainan, Pilih, Rajah } from '../../../world/misi/jenis'
import { has, keep, take } from '../../../world/misi/keadaan'
import { useKandungan } from '../../../world/misi/muat'
import { useMisi } from '../../../world/misi/store'
import { contoh, HAD_TULIS, kocok, pilih as pilihKad, sambung, semak, susunanAwal, taruh, tinggalBetul, type Susunan } from '../../../world/misi/tasmi'
import { Leather } from '../../kit/Leather'
import { Piece } from '../../kit/Piece'
import { CloseIcon } from '../../icons'
import { cityOnMap, drawLands } from '../rantau'
import { BuktiKad } from './Bukti'
import { Butang, Kata } from './Helaian'
import { useM, type M } from './bahasa'
import './Tasmi.css'

interface Alat<B extends Bahagian = Bahagian> {
  b: B
  s: Susunan
  set: (s: Susunan) => void
  /** Marked after handing in. */
  salah: string[]
  /** Accepted work, only to be looked at. */
  baca: boolean
  /** Words of this part; and what a card or a place is called. */
  x: (kunci: string) => string
  xs: (kunci: string) => string[]
  label: (id: string, jenis?: 'kad' | 'bekas') => string
  M: M
}

/* ------------------------------------------------------------------ dragging with a mouse */

let lepas = 0
/** The click that follows a drag is not a choice. */
const baruLepas = () => performance.now() - lepas < 80
/** A card follows the mouse; where it is let go, the nearest `data-letak` takes it. */
function useBawa(letak: (id: string, ke: string | null) => void) {
  const [hantu, setHantu] = useState<{ id: string; x: number; y: number; w: number } | null>(null)
  const mula = useCallback(
    (e: PE<HTMLElement>, id: string) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      const el = e.currentTarget
      const [x0, y0, w] = [e.clientX, e.clientY, el.getBoundingClientRect().width]
      let jalan = false
      const onMove = (ev: PointerEvent) => {
        if (!jalan && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return
        jalan = true
        setHantu({ id, x: ev.clientX, y: ev.clientY, w })
      }
      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        setHantu(null)
        if (!jalan) return
        lepas = performance.now()
        const di = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-letak]')
        letak(id, di ? di.dataset.letak! : null)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [letak],
  )
  return { hantu, mula }
}
function Hantu({ h, children }: { h: { x: number; y: number; w: number } | null; children: ReactNode }) {
  return (
    h && (
      <div className="tkad tkad--hantu" style={{ left: h.x, top: h.y, width: h.w }} aria-hidden="true">
        {children}
      </div>
    )
  )
}

/* ------------------------------------------------------------------ sentences with gaps */

function IsiBahagian({ b, s, set, salah, baca, xs, label }: Alat<IsiRuang>) {
  const [pegang, setPegang] = useState<string | null>(null)
  const p = s.p ?? {}
  const letak = useCallback((id: string, ke: string | null) => (set(taruh(b, s, id, ke)), setPegang(null), tap('ui', 1.1)), [b, s, set])
  const { hantu, mula } = useBawa(letak)
  const jubin = useMemo(() => kocok(b.jubin, b.id), [b])
  const dipakai = Object.values(p)
  return (
    <>
      <div className="tayat">
        {xs('ayat').map((q, i) => (
          <p key={i}>
            {q.split(/(\[\w+\])/).map((bit, k) => {
              const r = /^\[(\w+)\]$/.exec(bit)?.[1]
              if (!r) return <span key={k}>{bit}</span>
              const isi = p[r]
              return (
                <button
                  key={k}
                  className="truang"
                  data-letak={r}
                  data-isi={!!isi}
                  data-salah={salah.includes(r)}
                  data-sedia={!!pegang && !isi}
                  disabled={baca}
                  aria-label={isi ? label(isi) : '…'}
                  onClick={() => !baruLepas() && (pegang ? letak(pegang, r) : isi && letak(isi, null))}
                >
                  {isi ? label(isi) : ' '}
                </button>
              )
            })}
          </p>
        ))}
      </div>
      {!baca && (
        <div className="tdulang">
          {jubin.map((j) => {
            const sudah = dipakai.filter((q) => q === j).length >= b.jubin.filter((q) => q === j).length
            return (
              <button key={j} className="tkad" data-guna={sudah} aria-pressed={pegang === j} onPointerDown={(e) => mula(e, j)} onClick={() => !baruLepas() && setPegang(pegang === j ? null : j)}>
                {label(j)}
              </button>
            )
          })}
        </div>
      )}
      <Hantu h={hantu}>{hantu && label(hantu.id)}</Hantu>
    </>
  )
}

/* ------------------------------------------------------------------ cards into places */

let peta: HTMLCanvasElement | null = null
/** Where a city's name stands beside its point (parts of its own size), so that neighbours keep apart. */
const SISI: Record<string, [number, number]> = { kufah: [-88, -92], basrah: [-22, 8], baghdad: [-30, -100], madinah: [-50, -82], makkah: [-50, -18] }

function AsingBahagian({ b, s, set, salah, baca, label, M }: Alat<Asing>) {
  const [pegang, setPegang] = useState<string | null>(null)
  const p = s.p ?? {}
  const letak = useCallback((id: string, ke: string | null) => (set(taruh(b, s, id, ke)), setPegang(null), tap('ui', 1.1)), [b, s, set])
  const { hantu, mula } = useBawa(letak)
  const kad = useMemo(() => kocok(b.kad, b.id), [b])
  const bekas = useMemo(() => (b.jenis === 'pasang' ? kocok(b.bekas, `${b.id}b`) : b.bekas), [b])
  const sentuh = (id: string) => {
    if (baruLepas()) return
    if (p[id] && !pegang) letak(id, null)
    else setPegang(pegang === id ? null : id)
  }
  const kadEl = (id: string) => (
    <button key={id} className="tkad" data-salah={salah.includes(id)} aria-pressed={pegang === id} disabled={baca} onPointerDown={(e) => mula(e, id)} onClick={(e) => (e.stopPropagation(), sentuh(id))}>
      {label(id)}
    </button>
  )
  const tempat = (id: string, kelas: string, gaya?: CSSProperties) => {
    const isi = kad.filter((k) => p[k] === id)
    return (
      <div key={id} className={kelas} style={gaya} data-letak={id} data-sedia={!!pegang} data-penuh={isi.length > 0} onClick={() => pegang && letak(pegang, id)}>
        <button className="tbekas__nama" disabled={baca || !pegang} onClick={(e) => (e.stopPropagation(), pegang && letak(pegang, id))}>
          {label(id, 'bekas')}
        </button>
        {isi.map(kadEl)}
      </div>
    )
  }
  const dulang = !baca && (
    <div className="tdulang" data-letak="">
      {kad.filter((k) => !p[k]).map(kadEl)}
      {kad.every((k) => p[k]) && <small>{M.m('ui.dulangKosong')}</small>}
    </div>
  )
  return (
    <>
      {b.jenis !== 'peta' && dulang}
      {b.jenis === 'peta' ? (
        <div className="tpetak">
          {dulang}
          <div className="tpeta" dir="ltr">
            <div ref={(el) => void (el && !el.firstChild && el.append((peta ??= drawLands())))} />
            {bekas.map((id) => {
              const [x, y] = cityOnMap(id as never)
              const [sx, sy] = SISI[id] ?? [-50, -50]
              return (
                <Fragment key={id}>
                  <i className="tpeta__titik" style={{ left: `${x}%`, top: `${y}%` }} />
                  {tempat(id, 'tpeta__kota', { left: `${x}%`, top: `${y}%`, transform: `translate(${sx}%, ${sy}%)` })}
                </Fragment>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="tbekas" data-jenis={b.jenis} style={{ '--n': Math.min(3, bekas.length) } as CSSProperties}>
          {bekas.map((id) => tempat(id, 'tbekas__satu'))}
        </div>
      )}
      <Hantu h={hantu}>{hantu && label(hantu.id)}</Hantu>
    </>
  )
}

/* ------------------------------------------------------------------ names joined by lines */

const TALI: Record<Hubungan, string> = { ajar: '#a8691c', kerabat: '#1f6b57', ganti: '#9b3a24', nama: '#3f5573' }
/** Cords of different kinds between the same two names bow apart. */
const LENTUR: Record<Hubungan, number> = { ajar: 1, kerabat: -2.6, ganti: -2.6, nama: 3 }

function RajahBahagian({ b, s, set, salah, baca, label, M }: Alat<Rajah>) {
  const { m } = M
  const papan = useRef<HTMLDivElement>(null)
  const [dari, setDari] = useState<string | null>(null)
  const [garis, setGaris] = useState<Hubungan>(b.garis[0])
  const g = s.g ?? []
  const urut = useMemo(() => kocok(b.kad, b.id), [b])
  /** Where a name lies on the board, in hundredths; at first in two loose rows, every other name nearer the middle, so that a cord between two passes a third. */
  const di = (id: string): [number, number] => {
    const p = s.p?.[id]?.split(',').map(Number)
    if (p?.length === 2 && p.every(Number.isFinite)) return p as [number, number]
    const i = urut.indexOf(id)
    const atas = Math.ceil(urut.length / 2)
    const [k, n] = i < atas ? [i, atas] : [i - atas, urut.length - atas]
    const masuk = n > 2 && k % 2 ? 19 : 0
    return [((k + 0.5) / n) * 84 + 8, i < atas ? 17 + masuk : 83 - masuk]
  }
  const pindah = (e: PE<HTMLButtonElement>, id: string) => {
    if (baca || !papan.current) return
    const r = papan.current.getBoundingClientRect()
    const [x0, y0] = [e.clientX, e.clientY]
    const el = e.currentTarget
    let jalan = false
    let p = ''
    el.setPointerCapture(e.pointerId)
    const onMove = (ev: PointerEvent) => {
      if (!jalan && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return
      jalan = true
      const x = Math.min(92, Math.max(8, ((ev.clientX - r.left) / r.width) * 100))
      const y = Math.min(90, Math.max(10, ((ev.clientY - r.top) / r.height) * 100))
      p = `${x.toFixed(1)},${y.toFixed(1)}`
      set({ ...s, p: { ...s.p, [id]: p } })
    }
    const onUp = () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      if (!jalan) sentuh(id)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
  }
  const sentuh = (id: string) => {
    if (baca) return
    if (!dari) return setDari(id)
    if (dari !== id) {
      set(sambung(s, dari, id, garis))
      tap('ui', 1.1)
    }
    setDari(null)
  }
  const buang = (q: string) => set({ ...s, g: g.filter((k) => k !== q) })
  const urai = (q: string) => {
    const [a, rest] = q.split('>')
    const [c, jenis] = rest.split(':')
    return { a, c, jenis: jenis as Hubungan }
  }
  return (
    <div className="tpapan">
      <div className="trajah" ref={papan} dir="ltr">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {g.map((q) => {
            const { a, c, jenis } = urai(q)
            const [[x1, y1], [x2, y2]] = [di(a), di(c)]
            const [mx, my] = [(x1 + x2) / 2 + (y2 - y1) * 0.07 * LENTUR[jenis], (y1 + y2) / 2 - (x2 - x1) * 0.05 * LENTUR[jenis]]
            return <path key={q} d={`M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}`} stroke={salah.includes(q) ? '#c0402a' : TALI[jenis]} data-jenis={jenis} vectorEffect="non-scaling-stroke" />
          })}
        </svg>
        {g.map((q) => {
          // The arrow head lies in the middle of its cord, turned the way it runs on the screen.
          const { a, c, jenis } = urai(q)
          const [[x1, y1], [x2, y2]] = [di(a), di(c)]
          return (
            <button key={q} className="trajah__anak" style={{ left: `${(x1 + x2) / 2 + (y2 - y1) * 0.035 * LENTUR[jenis]}%`, top: `${(y1 + y2) / 2 - (x2 - x1) * 0.025 * LENTUR[jenis]}%`, '--dx': x2 - x1, '--dy': y2 - y1, color: salah.includes(q) ? '#c0402a' : TALI[jenis] } as CSSProperties} disabled={baca} onClick={() => buang(q)} aria-label={m('ui.buangGaris', { a: label(a), b: label(c) })}>
              <svg viewBox="-10 -10 20 20" style={{ transform: `rotate(${(Math.atan2((y2 - y1) * NISBAH, x2 - x1) * 180) / Math.PI}deg)` }}>
                {/* Kinship runs both ways: a knot, not an arrow. */}
                <path d={jenis === 'kerabat' ? 'M-6 0L0-6L6 0L0 6Z' : 'M-7-7L8 0L-7 7L-3 0Z'} />
              </svg>
            </button>
          )
        })}
        {b.kad.map((id) => {
          const [x, y] = di(id)
          return (
            <button
              key={id}
              className="tkad trajah__nama"
              style={{ left: `${x}%`, top: `${y}%`, maxWidth: `${b.kad.length > 4 ? 27 : 36}%` }}
              aria-pressed={dari === id}
              disabled={baca}
              onPointerDown={(e) => pindah(e, id)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                sentuh(id)
              }}
              dir="auto"
            >
              {label(id)}
            </button>
          )
        })}
      </div>
      {/* What kind of line, what to touch next, and the lines drawn so far, in words. */}
      <div className="tpapan__sisi">
        {!baca && b.garis.length > 1 && (
          <div className="tgaris" role="radiogroup" aria-label={m('ui.jenisGaris')}>
            {b.garis.map((q) => (
              <button key={q} role="radio" aria-checked={garis === q} onClick={() => setGaris(q)}>
                <i style={{ background: TALI[q] }} />
                {m(`garis.${q}`)}
              </button>
            ))}
          </div>
        )}
        {!baca && <p className="tpandu">{dari ? m('ui.pilihTuju', { nama: label(dari) }) : m('ui.pilihMula', { garis: m(`garis.${garis}`) })}</p>}
        {!!g.length && (
          <ul className="tsenarai">
            {g.map((q) => {
              const { a, c, jenis } = urai(q)
              return (
                <li key={q} data-salah={salah.includes(q)}>
                  <span>
                    {label(a)} <em>{m(`garis.${jenis}Ayat`)}</em> {label(c)}
                  </span>
                  {!baca && (
                    <>
                      <button onClick={() => set(sambung(s, c, a, jenis))}>{m('ui.terbalikkan')}</button>
                      <button onClick={() => buang(q)} aria-label={m('ui.buangGaris', { a: label(a), b: label(c) })}>
                        ✕
                      </button>
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
/** The board is wider than high; its hundredths are not square. */
const NISBAH = 0.5

/* ------------------------------------------------------------------ words to underline */

function GarisBahagian({ b, s, set, salah, baca, x, xs }: Alat<Garis>) {
  const g = s.g ?? []
  return (
    <div className="tteks">
      {b.teks.map((q) => (
        <p key={q.id} className="tkertas">
          {x(`${q.id}.nama`) && <small>{x(`${q.id}.nama`)}</small>}
          {xs(`${q.id}.teks`).map((f, i) => {
            const id = `${q.id}.${i}`
            return (
              <button key={id} aria-pressed={g.includes(id)} data-salah={salah.includes(id)} disabled={baca} onClick={() => (set(pilihKad(b, s, id)), tap('ui', 1.2))}>
                {f}
              </button>
            )
          })}
        </p>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ cards to choose */

function Tulis({ s, set, baca, M, letak }: { s: Susunan; set: (s: Susunan) => void; baca: boolean; M: M; letak: string }) {
  if (baca && !s.x) return null
  return (
    <label className="ttulis">
      <span>{letak}</span>
      <textarea value={s.x ?? ''} maxLength={HAD_TULIS} rows={2} disabled={baca} dir="auto" onChange={(e) => set({ ...s, x: e.target.value })} />
      {!baca && <small>{M.m('ui.tidakDinilai')}</small>}
    </label>
  )
}

function PilihBahagian({ b, s, set, salah, baca, label, M }: Alat<Pilih>) {
  const g = s.g ?? []
  const kad = useMemo(() => (b.jenis === 'tanda' ? b.kad : kocok(b.kad, b.id)), [b])
  return (
    <>
      <div className="tpilih" data-jenis={b.jenis}>
        {(baca ? kad.filter((k) => g.includes(k)) : kad).map((id) => (
          <button key={id} role={b.satu ? 'radio' : 'checkbox'} aria-checked={g.includes(id)} data-salah={salah.includes(id)} disabled={baca} onClick={() => (set(pilihKad(b, s, id)), tap('ui', 1.15))}>
            <i aria-hidden="true" />
            <span>{label(id)}</span>
          </button>
        ))}
      </div>
      {b.tulis && <Tulis s={s} set={set} baca={baca} M={M} letak={M.m('ui.ayatSendiri')} />}
    </>
  )
}

/* ------------------------------------------------------------------ a page of one's own */

function HalamanBahagian({ b, s, set, salah, baca, label, M }: Alat<Halaman>) {
  const { m } = M
  const g = s.g ?? []
  const pindah = (i: number, ke: number) => {
    const n = [...g]
    ;[n[i], n[ke]] = [n[ke], n[i]]
    set({ ...s, g: n })
  }
  const tajuk = s.t === 'sendiri' ? s.x : s.t && label(s.t)
  const isi = useMemo(() => kocok(b.isi, b.id), [b])
  return (
    <div className="thalaman" data-baca={baca}>
      {!baca && (
        <div className="thalaman__pilih">
          <h4>{m('ui.pilihTajuk')}</h4>
          <div className="tpilih" role="radiogroup">
            {[...kocok(b.tajuk, `${b.id}t`), ...(b.tulis ? ['sendiri'] : [])].map((id) => (
              <button key={id} role="radio" aria-checked={s.t === id} data-salah={salah.includes(id)} onClick={() => set({ ...s, t: id })}>
                <i aria-hidden="true" />
                <span>{id === 'sendiri' ? m('ui.tajukSendiri') : label(id)}</span>
              </button>
            ))}
          </div>
          {s.t === 'sendiri' && <input className="tinput" value={s.x ?? ''} maxLength={90} dir="auto" aria-label={m('ui.tajukSendiri')} onChange={(e) => set({ ...s, x: e.target.value })} />}
          <h4>{m('ui.tambahIsi')}</h4>
          <div className="tpilih">
            {isi.map((id) => (
              <button key={id} role="checkbox" aria-checked={g.includes(id)} data-salah={salah.includes(id)} onClick={() => (set(pilihKad(b, s, id)), tap('ui', 1.15))}>
                <i aria-hidden="true" />
                <span>{label(id)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="thalaman__muka" data-rupa={b.rupa}>
        <Piece name="khatam" />
        <h3 dir="auto">{tajuk || m('ui.tajukKosong')}</h3>
        <ol>
          {g.map((id, i) => (
            <li key={id} data-salah={salah.includes(id)}>
              <span>{label(id)}</span>
              {!baca && (
                <span className="thalaman__gerak">
                  <button disabled={!i} onClick={() => pindah(i, i - 1)} aria-label={m('ui.keAtas')}>
                    ▲
                  </button>
                  <button disabled={i === g.length - 1} onClick={() => pindah(i, i + 1)} aria-label={m('ui.keBawah')}>
                    ▼
                  </button>
                </span>
              )}
            </li>
          ))}
        </ol>
        {!g.length && <p>{m('ui.halamanKosong')}</p>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ one part, whichever it is */

export function BahagianPapar({ misi, permainan, b, s, set, salah, baca, separuh = false }: { misi: string; permainan: 1 | 2; b: Bahagian; s: Susunan; set: (s: Susunan) => void; salah: string[]; baca: boolean; separuh?: boolean }) {
  const { t } = useTranslation()
  const M = useM()
  const { m, senarai, ada } = M
  const akar = `${misi}.t.${permainan}.${b.id}`
  const x = (k: string) => (ada(`${akar}.${k}`) ? m(`${akar}.${k}`) : '')
  const label = (id: string, jenis: 'kad' | 'bekas' = 'kad') => {
    const sendiri = `${akar}.${jenis}.${id}`
    if (ada(sendiri)) return m(sendiri)
    if (ada(`${akar}.kad.${id}`)) return m(`${akar}.kad.${id}`)
    if (BUKTI[id]) return m(`bukti.${id}`)
    if (ada(`nama.${id}`)) return m(`nama.${id}`)
    return t(`world.cities.${id}`, { defaultValue: M.nama(id) })
  }
  const semua = { s, set, salah, baca, x, xs: (k: string) => senarai(`${akar}.${k}`), label, M }
  const isi = () => {
    switch (b.jenis) {
      case 'isi':
        return <IsiBahagian {...semua} b={b} />
      case 'pasang':
      case 'asing':
      case 'peta':
        return <AsingBahagian {...semua} b={b} />
      case 'rajah':
        return <RajahBahagian {...semua} b={b} />
      case 'garis':
        return <GarisBahagian {...semua} b={b} />
      case 'halaman':
        return <HalamanBahagian {...semua} b={b} />
      default:
        return <PilihBahagian {...semua} b={b} />
    }
  }
  return (
    <section className="tbahagian" data-jenis={b.jenis} data-separuh={separuh || undefined}>
      {x('arah') && <h3>{x('arah')}</h3>}
      {isi()}
    </section>
  )
}

/* ------------------------------------------------------------------ the session */

const KOSONG: Record<string, Susunan> = {}

/** Parts that need the whole width of the table; the others stand two by two. */
const PENUH = ['rajah', 'halaman', 'isi']
function separuhan(bahagian: Bahagian[]) {
  const dua: Record<string, boolean> = {}
  for (let i = 0; i < bahagian.length - 1; i++) {
    if (PENUH.includes(bahagian[i].jenis) || PENUH.includes(bahagian[i + 1].jenis)) continue
    dua[bahagian[i].id] = dua[bahagian[i + 1].id] = true
    i++
  }
  return dua
}

/** Test builds only: lets a script lay out what the sources say, or something else (tools/uji). */
function UntukUjian({ isi }: { isi: object }) {
  useEffect(() => {
    ;(window as unknown as { __rawiTasmi?: object }).__rawiTasmi = isi
  }, [isi])
  return null
}

export function TasmiPanel({ misi, latih = false }: { misi: string; latih?: boolean }) {
  const M = useM()
  const { m } = M
  const { t } = useTranslation()
  const kota = usePlace((s) => s.place)
  const d = useKandungan((s) => s.misi[misi])
  const state = useMisi((s) => s.state)
  const act = useMisi((s) => s.act)
  const [latihan, setLatihan] = useState<Record<string, Record<string, Susunan>>>({})
  const [latihLulus, setLatihLulus] = useState(0)
  const [keputusan, setKeputusan] = useState<Record<string, { salah: string[]; kurang: boolean }> | null>(null)
  const [bukti, setBukti] = useState(false)
  const [baru, setBaru] = useState(false)
  const badan = useRef<HTMLDivElement>(null)
  if (!d) return null

  const lulus1 = latih ? latihLulus > 0 : has(state, misi, '1')
  const n: 1 | 2 = lulus1 ? 2 : 1
  const kunci = `${misi}.${n}`
  const game: Permainan = d.tasmi[n - 1]
  const sus = (latih ? latihan[kunci] : (state.draft[kunci] as Record<string, Susunan> | undefined)) ?? KOSONG
  const susOf = (b: Bahagian) => sus[b.id] ?? susunanAwal(b)
  const set = (b: Bahagian, s: Susunan) => {
    if (keputusan) setKeputusan(null)
    const next = { ...sus, [b.id]: s }
    if (latih) setLatihan((q) => ({ ...q, [kunci]: next }))
    else act((g) => keep(g, kunci, next), true)
  }
  const letakSemua = (isi: Record<string, Susunan>) => (latih ? setLatihan((q) => ({ ...q, [kunci]: isi })) : act((g) => keep(g, kunci, isi), true))
  const guru = m(`orang.${GURU[kota]}`)
  const dua = separuhan(game.bahagian)
  const ada = !!keputusan && Object.values(keputusan).some((q) => q.salah.length || q.kurang)
  const hantar = () => {
    const hasil = Object.fromEntries(game.bahagian.map((b) => [b.id, semak(b, susOf(b))]))
    if (Object.values(hasil).some((q) => !q.ok)) {
      tap('ui', 0.72)
      setKeputusan(hasil)
      badan.current?.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    tap('ui', 1.4)
    setKeputusan(null)
    setBukti(false)
    badan.current?.scrollTo({ top: 0 })
    const siap = Object.fromEntries(game.bahagian.map((b) => [b.id, susOf(b)]))
    if (latih) {
      if (n === 2) useMisi.getState().open({ kind: 'guru', kata: 'ui.latihanSiap' })
      else {
        setLatihLulus(1)
        setBaru(true)
      }
      return
    }
    const kerja = { ...(state.works[misi] as object | undefined), [n]: siap }
    act((g) => take(g, misi, `${n}`, kerja))
    if (n === 2) useMisi.getState().open({ kind: 'hasil', misi })
    else setBaru(true)
  }
  const cubaLagi = () => {
    const next = Object.fromEntries(game.bahagian.map((b) => [b.id, tinggalBetul(b, susOf(b))]))
    if (latih) setLatihan((q) => ({ ...q, [kunci]: next }))
    else act((g) => keep(g, kunci, next), true)
    setKeputusan(null)
  }

  return (
    <div className="tasmi" role="dialog" aria-modal="true" aria-label={m('ui.tasmi')} data-pendek={game.bahagian.length < 3 && game.bahagian.every((b) => b.jenis === 'isi' || (b.jenis === 'pilih' && !b.tulis))} onPointerDown={(e) => e.stopPropagation()}>
      <Leather />
      {import.meta.env.VITE_USE_EMULATORS === '1' && <UntukUjian isi={{ bahagian: game.bahagian, contoh, letak: letakSemua, ditanda: ada }} />}
      <header className="tasmi__kepala">
        <Piece name="kitab-emas" />
        <div>
          <h2 className="gilt">{m(`${misi}.t.${n}.tajuk`)}</h2>
          <p>
            {m(latih ? 'ui.latihanKecil' : 'ui.tasmiKecil')} · {m(`${misi}.tajuk`)}
          </p>
        </div>
        <ol className="tasmi__dua" aria-label={m('ui.bahagianKe', { n })}>
          {[1, 2].map((q) => (
            <li key={q} data-kini={q === n} data-siap={q < n}>
              {q < n ? '✓' : q}
            </li>
          ))}
        </ol>
        <button className="world__chip" onClick={useMisi.getState().close} aria-label={t('world.close')}>
          <CloseIcon />
        </button>
      </header>
      <div className="tasmi__badan" ref={badan} key={n}>
        <Kata siapa={guru}>{ada ? m(`${misi}.t.petunjuk`) : baru ? m('ui.pertamaBetul') : m(`${misi}.t.kata`)}</Kata>
        {ada && (
          <p className="tasmi__semak" role="status">
            {m(Object.values(keputusan).some((q) => q.salah.length) ? 'ui.adaSalah' : 'ui.belumLengkap')}
          </p>
        )}
        <p className="tasmi__arah">{m(`${misi}.t.${n}.arah`)}</p>
        {bukti && (
          <div className="mbukti__dua">
            {d.ajar.map((q) => (
              <BuktiKad key={q} id={q} />
            ))}
          </div>
        )}
        {game.bahagian.map((b) => (
          <BahagianPapar key={b.id} misi={misi} permainan={n} b={b} s={susOf(b)} set={(s) => set(b, s)} salah={keputusan?.[b.id]?.salah ?? []} baca={false} separuh={dua[b.id]} />
        ))}
      </div>
      <footer className="tasmi__kaki">
        <Butang onClick={() => setBukti((q) => !q)}>{m(bukti ? 'ui.tutupBukti' : 'ui.tunjukBukti')}</Butang>
        <Butang onClick={() => useMisi.getState().open({ kind: 'ajar', misi })}>{m('ui.ulangPelajaran')}</Butang>
        <Butang onClick={useMisi.getState().close}>{m('ui.datangKemudian')}</Butang>
        {ada ? (
          <Butang utama onClick={cubaLagi}>
            {m('ui.cubaLagi')}
          </Butang>
        ) : (
          <Butang utama onClick={hantar}>
            {m('ui.semak')}
          </Butang>
        )}
      </footer>
    </div>
  )
}
