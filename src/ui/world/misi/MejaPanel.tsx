/*
 * The table on screen: the 3D table fills it, and a leather card beside it says what is to be done, how
 * far it has come, and gives every move as a button too, for the keyboard and for who cannot drag.
 */
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLessMotion } from '../../../app/settings'
import { tap } from '../../../audio/mixer'
import type { Peringkat } from '../../../world/misi/jenis'
import { keep, take, tierOf } from '../../../world/misi/keadaan'
import { isiSlot, kiraan, langkah as buat, letakDi, mula, seterusnya, siap as cukup, type Arah, type Kerja, type Tindakan } from '../../../world/misi/langkah'
import type { Ruang } from '../../../world/misi/meja/Meja'
import { useKandungan } from '../../../world/misi/muat'
import { useMisi, type Panel } from '../../../world/misi/store'
import { CloseIcon } from '../../icons'
import { Butang } from './Helaian'
import { Jaring } from './Jaring'
import { useM, type M } from './bahasa'

const Meja = lazy(() => import('../../../world/misi/meja/Meja'))

const PETAK_SEKALI = 5
const ANAK_PANAH: Record<string, Arah> = { ArrowUp: 'U', ArrowDown: 'S', ArrowLeft: 'B', ArrowRight: 'T' }

export function MejaPanel({ panel }: { panel: Extract<Panel, { kind: 'meja' }> }) {
  const { misi, langkah } = panel
  const senaraiPeringkat = useKandungan((s) => s.misi[misi]?.[langkah].peringkat)
  if (!senaraiPeringkat?.length) return null
  return <MejaIsi key={`${misi}.${langkah}`} misi={misi} langkah={langkah} semua={senaraiPeringkat} />
}

function MejaIsi({ misi, langkah, semua }: { misi: string; langkah: 'a' | 'b' | 'bantu'; semua: Peringkat[] }) {
  const { t } = useTranslation()
  const M = useM()
  const { m, senarai } = M
  const kunci = `${misi}.${langkah}`
  const [{ i, s }, setKerja] = useState<{ i: number; s: Kerja }>(() => {
    const d = useMisi.getState().state.draft[kunci] as { i?: number; s?: Kerja } | undefined
    const i = Math.min(Math.max(0, Number(d?.i) || 0), semua.length - 1)
    return { i, s: d?.s && Array.isArray(d.s.ok) && d.s.n ? { ...d.s, silap: 0 } : mula(semua[i]) }
  })
  const [pilih, setPilih] = useState<string | null>(null)
  const [petunjuk, setPetunjuk] = useState(0)
  const [sedia, setSedia] = useState(false)
  /** No table to draw (no network, no graphics): the buttons still do every step. */
  const [gagal, setGagal] = useState(false)
  const [ralat, setRalat] = useState(0)
  const [ruang, setRuang] = useState<Ruang | null>(null)
  const [kontras, setKontras] = useState(false)
  const kad = useRef<HTMLElement>(null)
  const p = semua[i]
  const siap = cukup(p, s)
  const akhir = i === semua.length - 1
  const kini = useRef({ i, s })
  useEffect(() => {
    kini.current = { i, s }
  }, [i, s])

  const act = useCallback(
    (a: Tindakan) => {
      const { i, s } = kini.current
      const q = semua[i]
      const n = buat(q, s, a)
      if (n === s) return
      kini.current = { i, s: n }
      setKerja({ i, s: n })
      if (n.silap > s.silap) {
        tap('ui', 0.72)
        setRalat((r) => r + 1)
      } else if (a.buat !== 'nilai' || n.ok.length !== s.ok.length) tap('ui', q.jenis === 'gosok' ? 1.5 : 1.15)
      const st = useMisi.getState()
      if (cukup(q, n) && i === semua.length - 1) {
        // The last thing is done: written at once, so that leaving now loses nothing.
        if (langkah === 'bantu' && useKandungan.getState().misi[misi].bantu.di) st.act((g) => keep(keep(g, kunci, undefined), `${misi}.pesan`, { terima: true, beli: true }))
        else st.act((g) => take(g, misi, langkah))
      } else st.act((g) => keep(g, kunci, { i, s: n }), true)
    },
    [semua, misi, langkah, kunci],
  )

  const terus = () => {
    if (!akhir) {
      const n = { i: i + 1, s: mula(semua[i + 1]) }
      setKerja(n)
      setPilih(null)
      setPetunjuk(0)
      useMisi.getState().act((g) => keep(g, kunci, n), true)
      return
    }
    const st = useMisi.getState()
    if (langkah !== 'bantu') st.open({ kind: 'nota', misi, langkah, baru: true })
    else if (useKandungan.getState().misi[misi].bantu.di) st.close()
    else st.open({ kind: 'guru', kata: `${misi}.bantu.siap` })
  }

  // Test builds only: what lies on the table, and the next right move.
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiMeja?: object }).__rawiMeja = { p, s, act, siap, i, semua: semua.length, depan: seterusnya(p, s) }
  })

  // What the card and the top line leave free for the table.
  useLayoutEffect(() => {
    const el = kad.current
    if (!el) return
    const ukur = () => {
      const r = el.getBoundingClientRect()
      const w = window.innerWidth
      const tepi = 12
      setRuang(r.left > w / 2 ? { kiri: tepi, kanan: w - r.left + tepi, atas: 34, bawah: 14 } : { kiri: r.right + tepi, kanan: tepi, atas: 34, bawah: 14 })
    }
    ukur()
    const o = new ResizeObserver(ukur)
    o.observe(el)
    window.addEventListener('resize', ukur)
    return () => {
      o.disconnect()
      window.removeEventListener('resize', ukur)
    }
  }, [])
  useEffect(() => {
    if (p.jenis !== 'tolak') return
    const onKey = (e: KeyboardEvent) => {
      const arah = ANAK_PANAH[e.key]
      if (!arah) return
      e.preventDefault()
      act({ buat: 'jalan', arah })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [p, act])
  useEffect(() => {
    if (siap) kad.current?.querySelector<HTMLElement>('[data-utama]')?.focus({ preventScroll: true })
  }, [siap, i])

  // Two tries that did not fit bring the hint out by themselves; each time it is asked for it says more, and last it points at the spot.
  const pet = senarai(`${kunci}.pet.${i}`)
  const bantu = Math.max(petunjuk, s.silap >= 2 ? 1 : 0)
  const depan = bantu > pet.length ? seterusnya(p, s) : null
  const kilau = depan && (depan.buat === 'tukar' && p.jenis === 'isi' ? (depan.tambah === p.besar ? 'besar' : 'kecil') : 'id' in depan ? depan.id.replace(/~$/, '') : depan.buat)
  const [ada, jumlah] = kiraan(p, s)
  const arahan = senarai(`${kunci}.buat`)[i] ?? ''
  const tenang = useLessMotion()

  return (
    <div className="mmeja" role="dialog" aria-modal="true" aria-label={arahan} onPointerDown={(e) => e.stopPropagation()}>
      <div className="mmeja__kanvas" data-sedia={sedia} data-kontras={!!p.kontras && kontras} dir="ltr">
        {ruang && (
          <Jaring ganti={null} onGagal={() => setGagal(true)}>
            <Suspense fallback={null}>
              <Meja p={p} s={s} siap={siap} act={act} kilau={kilau} pilih={pilih} setPilih={setPilih} tenang={tenang} ruang={ruang} onSedia={() => setSedia(true)} />
            </Suspense>
          </Jaring>
        )}
      </div>
      {(gagal || !sedia) && (
        <p className="mmeja__muat" data-gagal={gagal} role="status">
          {m(gagal ? 'ui.mejaGagal' : 'ui.sediaMeja')}
        </p>
      )}
      <aside className="mmeja__kad ticket" ref={kad}>
        <header>
          <p>
            {m(`${misi}.tajuk`)} · {m(`ui.aras.${tierOf(misi)}`)}
          </p>
          <button className="world__chip" onClick={useMisi.getState().close} aria-label={t('world.close')}>
            <CloseIcon />
          </button>
        </header>
        <div className="mmeja__isi">
          {siap ? (
            <div className="mmeja__siap">
              <h2 className="gilt">{m('ui.siapKerja')}</h2>
              <p>{senarai(`${kunci}.antara`)[i] ?? m(akhir ? 'ui.siapSemua' : 'ui.teruskanKerja')}</p>
            </div>
          ) : (
            <>
              <h2 key={i}>{arahan}</h2>
              <p className="mmeja__kira" aria-live="polite">
                <i style={{ inlineSize: `${(ada / Math.max(1, jumlah)) * 100}%` }} />
                <span>{p.jenis === 'gosok' ? `${Math.round((ada / jumlah) * 100)}%` : `${Math.min(ada, jumlah)}/${jumlah}`}</span>
                {semua.length > 1 && <small>{m('ui.peringkat', { n: i + 1, semua: semua.length })}</small>}
              </p>
              {ralat > 0 && s.silap > 0 && (
                <p className="mmeja__silap" key={ralat} role="status">
                  {m(`ui.silap.${p.jenis}`)}
                </p>
              )}
              {bantu > 0 && pet.length > 0 && (
                <p className="mmeja__pet" role="status">
                  {pet[Math.min(bantu, pet.length) - 1]}
                </p>
              )}
              <Kawalan p={p} s={s} act={act} pilih={pilih} setPilih={setPilih} M={M} />
            </>
          )}
        </div>
        <footer>
          {siap ? (
            <Butang utama onClick={terus}>
              {m(akhir ? 'ui.serahkan' : 'ui.teruskan')}
            </Butang>
          ) : (
            <>
              <Butang onClick={() => setPetunjuk(bantu + 1)} disabled={bantu > pet.length}>
                {m('ui.petunjuk')}
              </Butang>
              {(p.jenis === 'tolak' || (p.jenis === 'padan' && !p.tertib)) && (
                <Butang onClick={() => act({ buat: 'undur' })} disabled={!s.ok.length}>
                  {m('ui.undur')}
                </Butang>
              )}
              {p.kontras && (
                <Butang onClick={() => setKontras(!kontras)} pressed={kontras}>
                  {m('ui.kontras')}
                </Butang>
              )}
              {p.jenis === 'geser' && p.selaras && (
                <Butang
                  onClick={() => {
                    // One tap for whoever cannot slide: each thing goes to its mark.
                    for (const g of p.benda) {
                      if (g.lintang) act({ buat: 'nilai', id: `${g.id}~`, nilai: g.lintang.sasar })
                      act({ buat: 'nilai', id: g.id, nilai: g.sasar })
                    }
                  }}
                >
                  {m('ui.selaras')}
                </Butang>
              )}
              {p.jenis === 'tolak' && (
                <Butang onClick={() => act({ buat: 'semula' })} disabled={!s.ok.length}>
                  {m('ui.semula')}
                </Butang>
              )}
            </>
          )}
        </footer>
      </aside>
    </div>
  )
}

/** Every move as a button: the main way where amounts are chosen, a list that opens where things are dragged. */
function Kawalan({ p, s, act, pilih, setPilih, M }: { p: Peringkat; s: Kerja; act: (a: Tindakan) => void; pilih: string | null; setPilih: (id: string | null) => void; M: M }) {
  const { m, benda } = M
  switch (p.jenis) {
    case 'ambil':
      return (
        <>
          <ul className="mbarang">
            {p.barang.map((b) => {
              const n = s.n[b.id] ?? 0
              const mahu = p.senarai[b.id]
              return (
                <li key={b.id} data-mahu={!!mahu}>
                  <span>
                    <b>{benda(b.id)}</b>
                    {mahu ? <small>{m('ui.dalamSenarai', { n: mahu })}</small> : null}
                  </span>
                  <span className="mbarang__n">
                    <button onClick={() => act({ buat: 'tukar', id: b.id, tambah: -1 })} disabled={!n} aria-label={m('ui.kurang', { benda: benda(b.id) })}>
                      −
                    </button>
                    <output>{n}</output>
                    <button onClick={() => act({ buat: 'tukar', id: b.id, tambah: 1 })} aria-label={m('ui.tambah', { benda: benda(b.id) })}>
                      +
                    </button>
                  </span>
                </li>
              )
            })}
          </ul>
          <Butang utama onClick={() => act({ buat: 'tekan', id: 'bayar' })}>
            {m(p.percuma ? 'ui.bawa' : 'ui.bayar')}
          </Butang>
        </>
      )
    case 'isi':
      return (
        <div className="mpilihan">
          <button onClick={() => act({ buat: 'tukar', id: 'air', tambah: p.besar })}>{m('ui.senduk')}</button>
          <button onClick={() => act({ buat: 'tukar', id: 'air', tambah: p.kecil })}>{m('ui.cawan')}</button>
          <button onClick={() => act({ buat: 'tukar', id: 'air', tambah: -p.kecil })} disabled={!s.n.air}>
            {m('ui.keluarkan')}
          </button>
        </div>
      )
    case 'tolak':
      return (
        <div className="marah" dir="ltr">
          {(['U', 'B', 'S', 'T'] as const).map((a) => (
            <button key={a} data-arah={a} onClick={() => act({ buat: 'jalan', arah: a })} aria-label={m(`ui.arah.${a}`)}>
              {{ U: '▲', S: '▼', B: '◀', T: '▶' }[a]}
            </button>
          ))}
        </div>
      )
    case 'gosok':
      return (
        <div className="mpilihan">
          <button
            onClick={() => {
              let n = s
              for (let k = 0; k < PETAK_SEKALI; k++) {
                const a = seterusnya(p, n)
                if (!a) break
                n = buat(p, n, a)
                act(a)
              }
            }}
          >
            {m('ui.gosok')}
          </button>
        </div>
      )
    case 'geser':
      return (
        <Senarai M={M}>
          {p.benda.map((g) => {
            const siap = s.ok.includes(g.id)
            return (
              <label key={g.id} className="mgeser" data-siap={siap}>
                <span>{benda(g.id)}</span>
                <input type="range" min={0} max={1} step={0.02} value={s.n[g.id] ?? 0} disabled={siap} onChange={(e) => act({ buat: 'nilai', id: g.id, nilai: +e.target.value })} dir="ltr" />
                {g.lintang && <input type="range" min={0} max={1} step={0.02} value={s.n[`${g.id}~`] ?? 0} disabled={siap} onChange={(e) => act({ buat: 'nilai', id: `${g.id}~`, nilai: +e.target.value })} aria-label={m('ui.lintang', { benda: benda(g.id) })} dir="ltr" />}
              </label>
            )
          })}
        </Senarai>
      )
    case 'cari':
      return (
        <Senarai M={M}>
          <div className="mpilihan">
            {p.tempat.map((q) => {
              const buka = s.ok.includes(q.id)
              if (buka && (!q.isi || s.ok.includes(q.isi.id))) return null
              return (
                <button key={q.id} onClick={() => act({ buat: 'tekan', id: buka ? q.isi!.id : q.id })} data-kilau={buka}>
                  {buka ? m('ui.ambil', { benda: benda(q.isi!.id) }) : m(`ui.gerak.${q.gerak}`, { benda: benda(q.id) })}
                </button>
              )
            })}
          </div>
        </Senarai>
      )
    case 'tekan':
      return (
        <Senarai M={M}>
          <div className="mpilihan">
            {p.titik.map((q) =>
              s.ok.includes(q.id) ? null : (
                <button key={q.id} onClick={() => act({ buat: 'tekan', id: q.id })}>
                  {benda(q.id)}
                </button>
              ),
            )}
          </div>
        </Senarai>
      )
    case 'padan':
      return (
        <Senarai M={M}>
          <div className="mpilihan">
            {p.keping.map((b) =>
              letakDi(s, b.id) ? null : (
                <button key={b.id} aria-pressed={pilih === b.id} onClick={() => setPilih(pilih === b.id ? null : b.id)}>
                  {benda(b.id)}
                </button>
              ),
            )}
          </div>
          {pilih && (
            <div className="mpilihan mpilihan--ke">
              {p.putar && pilih in p.putar && <button onClick={() => act({ buat: 'putar', id: pilih })}>{m('ui.putar')}</button>}
              {p.slot.map((q) =>
                isiSlot(s, q.id) ? null : (
                  <button
                    key={q.id}
                    onClick={() => {
                      act({ buat: 'letak', id: pilih, ke: q.id })
                      setPilih(null)
                    }}
                  >
                    {m('ui.keTempat', { tempat: benda(q.id) })}
                  </button>
                ),
              )}
            </div>
          )}
        </Senarai>
      )
  }
}

/** The list of moves, closed until asked for: the table itself is the first way. */
function Senarai({ M, children }: { M: M; children: React.ReactNode }) {
  return (
    <details className="msenarai">
      <summary>{M.m('ui.senarai')}</summary>
      {children}
    </details>
  )
}
