/*
 * The map of the seven cities, as the owner drew it (RAWI-Peta-Tujuh-Kota.html): a painted parchment of
 * the lands, a little mosque rising at each city, and a plate that tells of the one looked at. It stands
 * before the world, and hangs on the travel board inside it (`papan`). One press on an open city sets out.
 */
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type SyntheticEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { setUpAccount } from '../../app/journey'
import { covered, lessMotion } from '../../app/settings'
import { usePlace } from '../../app/place'
import { useSession } from '../../app/session'
import { useAppStore } from '../../app/store'
import type { PlaceId } from '../../world/kota/kota'
import { JOURNEY, OPTIONAL, cityDone, cityOpen, missionsOf } from '../../world/misi/keadaan'
import { PREVIEW, mayGo, useMisi } from '../../world/misi/store'
import { BANDAR, LEBAR, NAMA_ALAM, TINGGI, unjur, type Bandar } from './bandar'
import { ZUM_MS, useMasuk } from './masuk'
import './PetaKota.css'

const GAMBAR = '/peta-kota/peta-kota.webp'
const GAMBAR_KECIL = '/peta-kota/peta-kota-kecil.webp'
/** A press that wanders further than this was a drag, not a tap. */
const SERET_PX = 12
const peratus = (v: number, dari: number) => `${(v / dari) * 100}%`
const JALUR = Array.from({ length: 8 }, (_, i) => i)
/** Specks of dust in the light: always the same ones. */
const DEBU = Array.from({ length: 20 }, (_, i) => ({ '--d': `${1 + (i % 3)}px`, left: `${(i * 61.8) % 100}%`, top: `${(i * 37.7 + 11) % 105}%`, animationDelay: `${-((i * 1.7) % 8)}s`, animationDuration: `${5 + ((i * 2.3) % 5)}s` }) as CSSProperties)

function Sudut() {
  return (
    <svg viewBox="0 0 70 70" aria-hidden="true">
      <path d="M1 69V1H69M4 52V4H52M1 37Q24 37 24 24Q37 24 37 1M8 8H21V21H8ZM5 14.5 14.5 5 24 14.5 14.5 24Z" />
      <path fill="#f2c372" d="m11 14.5 3.5-3.5 3.5 3.5-3.5 3.5ZM29 30l2 7 6 4-6 1-2 7-2-7-6-1 6-4Z" />
    </svg>
  )
}

function Permata() {
  return (
    <svg viewBox="-2 -2 104 104" aria-hidden="true">
      <path d="M50 1 64 16H84V36L99 50 84 64V84H64L50 99 36 84H16V64L1 50 16 36V16H36Z" fill="#0f3c32" stroke="#ffdd91" strokeWidth="2.5" />
      <path d="M50 9 62 22H78V38L91 50 78 62V78H62L50 91 38 78H22V62L9 50 22 38V22H38Z" stroke="#e2b266" />
      <path d="M50 22 54 35 50 44 46 35Z M29 39Q40 39 48 47V68Q40 60 29 60ZM71 39Q60 39 52 47V68Q60 60 71 60Z" fill="#ffdf96" stroke="none" />
      <path d="M24 44V65Q39 64 50 73 61 64 76 65V44" stroke="#ffdf96" strokeWidth="3" />
    </svg>
  )
}

function Kompas({ utara }: { utara: string }) {
  return (
    <svg className="peta__kompas" viewBox="-60 -70 120 133" aria-hidden="true">
      <circle r="43" fill="#ffdf9166" />
      <circle r="39" />
      <circle r="32" strokeDasharray="1 3" />
      {JALUR.map((i) => (
        <g key={i} transform={`rotate(${i * 45}) scale(${i % 2 ? 0.59 : 1})`}>
          <path fill="#542916" d="M0 -52L-9 -8 0 0Z" />
          <path fill="#ffe29a" d="M0 -52L9 -8 0 0Z" />
        </g>
      ))}
      <circle r="8" fill="#643815" />
      <circle r="4" fill="#ffdf91" />
      <text y="-55" textAnchor="middle" fontSize="14" fill="currentColor" strokeWidth=".4">
        {utara}
      </text>
    </svg>
  )
}

const Mangga = () => (
  <svg className="peta__mangga" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 11h12v9H6ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
  </svg>
)
const Siap = () => (
  <svg className="peta__siap" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)

/** One finger pressed and lifted in place is a tap; a drag, or two fingers, is not. */
function usePegang() {
  const s = useRef({ jari: new Set<number>(), x: 0, y: 0, bukan: false })
  return {
    onPointerDownCapture: (e: PointerEvent) => {
      const { jari } = s.current
      if (jari.size === 0) Object.assign(s.current, { x: e.clientX, y: e.clientY, bukan: false })
      jari.add(e.pointerId)
      if (jari.size > 1) s.current.bukan = true
    },
    onPointerMoveCapture: (e: PointerEvent) => {
      const { jari, x, y } = s.current
      if (jari.has(e.pointerId) && Math.hypot(e.clientX - x, e.clientY - y) > SERET_PX) s.current.bukan = true
    },
    onPointerUpCapture: (e: PointerEvent) => void s.current.jari.delete(e.pointerId),
    onPointerCancelCapture: (e: PointerEvent) => {
      s.current.jari.delete(e.pointerId)
      s.current.bukan = true
    },
    onPointerLeave: (e: PointerEvent) => void s.current.jari.delete(e.pointerId),
    // Enter and Space have no pointer behind them (detail 0) and always count. A press made for a second
    // thumb by jari.ts looks the same, but is not the browser's own: here two fingers are a pinch.
    onClickCapture: (e: MouseEvent) => {
      if (!s.current.bukan || (e.detail === 0 && e.nativeEvent.isTrusted)) return
      e.preventDefault()
      e.stopPropagation()
    },
  }
}

export function PetaKota({ papan = false }: { papan?: boolean }) {
  const { t, i18n } = useTranslation()
  const rtl = i18n.dir() === 'rtl'
  const state = useMisi((s) => s.state)
  const tutup = useMisi((s) => s.close)
  const sini = usePlace((s) => s.place)
  const tetamu = useSession((s) => s.status !== 'ready')
  const { pilih, pergi, tolak, nanti, tahu, sorot, masuk } = useMasuk(papan)
  /** Until something is looked at: on the board the next city to see, before the world the one last been in. */
  const [mula] = useState<PlaceId>(() => (papan ? (JOURNEY.find((c) => c !== sini && mayGo(state, c, tetamu) && !cityDone(state, c)) ?? sini) : 'madinah'))
  const kota = pilih ?? (papan ? mula : state.city)
  const b = BANDAR.find((c) => c.id === kota)!
  const nombor = BANDAR.indexOf(b)
  const [tiada, setTiada] = useState(false)
  const akar = useRef<HTMLElement>(null)
  const dunia = useRef<HTMLDivElement>(null)
  const panduan = useRef<HTMLDialogElement>(null)
  const pegang = usePegang()
  const [skrinPenuh, setSkrinPenuh] = useState(() => document.fullscreenElement !== null)

  const nama = (c: PlaceId) => t(`world.cities.${c}`)
  const buka = (c: PlaceId) => PREVIEW || cityOpen(state, c)
  const boleh = tahu && mayGo(state, kota, tetamu)
  const sebab = (c: PlaceId) => (buka(c) ? t('world.travel.guest') : t('world.travel.locked', { city: nama(JOURNEY[JOURNEY.indexOf(c) - 1]) }))
  const bil = missionsOf(kota).filter((m) => state.done.includes(m)).length
  const keluar = papan ? tutup : useAppStore.getState().showMenu
  const alih = (n: number) => sorot(BANDAR[(nombor + n + BANDAR.length) % BANDAR.length].id)

  // The map leans in to the city chosen, then its world takes over.
  useEffect(() => {
    const el = dunia.current
    if (!pergi || !el || lessMotion()) return
    const ke = BANDAR.find((c) => c.id === pergi)!
    const [x, y] = unjur(ke.lon, ke.lat)
    const k = 2.8
    const zum = el.animate([{ transform: 'none' }, { transform: `translate(${50 - (x / LEBAR) * 100 * k}%, ${50 - (y / TINGGI) * 100 * k}%) scale(${k})` }], { duration: ZUM_MS + 110, easing: 'cubic-bezier(.6,0,.33,1)', fill: 'forwards' })
    return () => zum.cancel()
  }, [pergi])

  // Keyboard: the city last been in has the focus once the save is read (before that it would count as a
  // choice of Madinah), and again when a journey could not be made.
  useEffect(() => {
    if (tahu && !pergi) akar.current?.querySelector<HTMLElement>('.peta__bandar[aria-current="true"]')?.focus({ preventScroll: true })
    // (Only as the map opens and when a journey ends here, not each time another city is looked at.)
  }, [pergi, tahu])

  const kekunci = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    kekunci.current = (e) => {
      if (covered() || pergi) return
      const maju = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (maju) {
        e.preventDefault()
        const id = BANDAR[(nombor + (rtl ? -maju : maju) + BANDAR.length) % BANDAR.length].id
        sorot(id)
        akar.current?.querySelector<HTMLElement>(`[data-bandar="${id}"]`)?.focus({ preventScroll: true })
      } else if (e.key === 'Enter' && e.target === document.body) void masuk(kota)
      else if (e.key === 'Escape' && !papan) useAppStore.getState().showMenu()
    }
  })
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => kekunci.current(e)
    const penuh = () => setSkrinPenuh(document.fullscreenElement !== null)
    window.addEventListener('keydown', tekan)
    document.addEventListener('fullscreenchange', penuh)
    return () => {
      window.removeEventListener('keydown', tekan)
      document.removeEventListener('fullscreenchange', penuh)
    }
  }, [])

  const penuhkan = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
  const lihat = (c: Bandar) => (e: PointerEvent) => e.pointerType === 'mouse' && sorot(c.id)
  const kurang = (e: SyntheticEvent) => {
    e.stopPropagation()
    setTiada(true)
  }

  return (
    <section
      ref={akar}
      className="peta"
      data-papan={papan}
      data-tiada={tiada}
      data-pergi={pergi !== null}
      role={papan ? 'dialog' : undefined}
      aria-modal={papan || undefined}
      aria-label={t('peta.tajuk')}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <main className="peta__atlas" inert={pergi !== null} {...pegang}>
        <div className="peta__medan" dir="ltr">
          <div className="peta__dunia" ref={dunia}>
            <img className="peta__gambar" draggable={false} src={GAMBAR} srcSet={`${GAMBAR_KECIL} 1672w, ${GAMBAR} 2675w`} sizes="(max-width: 960px) 66vw, 100vw" alt="" onError={kurang} />
            <svg className="peta__nama-alam" viewBox={`0 0 ${LEBAR} ${TINGGI}`} aria-hidden="true">
              {NAMA_ALAM.map((n) => (
                <text key={n.id} data-laut={n.laut} transform={`translate(${n.x} ${n.y}) rotate(${n.putar})`} style={{ fontSize: n.besar * (rtl ? 1.25 : 1), letterSpacing: rtl ? 0 : n.jarak }}>
                  {t(`peta.alam.${n.id}`)}
                </text>
              ))}
            </svg>
            {BANDAR.map((c) => {
              const terkunci = tahu && !buka(c.id)
              const siap = cityDone(state, c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  className="peta__bandar"
                  data-bandar={c.id}
                  data-aktif={c.id === kota}
                  data-kunci={terkunci}
                  data-gegar={tolak?.id === c.id ? tolak.n % 2 : undefined}
                  aria-current={c.id === kota}
                  aria-disabled={terkunci || undefined}
                  aria-label={`${terkunci ? nama(c.id) : t('peta.masukKe', { city: nama(c.id) })} · ${t(`peta.masjid.${c.id}`)}${terkunci ? ` · ${sebab(c.id)}` : ''}`}
                  style={{ left: peratus(c.x, LEBAR), top: peratus(c.y, TINGGI), width: peratus(c.w, LEBAR), height: peratus(c.h, TINGGI) }}
                  onPointerEnter={lihat(c)}
                  onFocus={() => sorot(c.id)}
                  onClick={() => void masuk(c.id)}
                >
                  <span className="peta__masjid" style={{ backgroundPosition: `${(c.petak % 2) * 100}% ${(Math.floor(c.petak / 2) * 100) / 3}%` }} />
                  <span className="peta__label" style={{ left: `${50 + ((c.nx - c.x) * 100) / c.w}%`, top: `${100 + ((c.ny - c.y) * 100) / c.h}%` }}>
                    <span dir="auto">{nama(c.id)}</span>
                    {terkunci ? <Mangga /> : siap && <Siap />}
                  </span>
                </button>
              )
            })}
            {BANDAR.map((c) => {
              const [x, y] = unjur(c.lon, c.lat)
              return <button key={c.id} type="button" className="peta__titik" data-titik={c.id} data-aktif={c.id === kota} tabIndex={-1} aria-hidden="true" style={{ left: peratus(x, LEBAR), top: peratus(y, TINGGI) }} onPointerEnter={lihat(c)} onClick={() => void masuk(c.id)} />
            })}
          </div>
          <div className="peta__teduh" />
          <div className="peta__debu" aria-hidden="true">
            {DEBU.map((d, i) => (
              <b key={i} style={d} />
            ))}
          </div>
          <Kompas utara={t('peta.utara')} />
        </div>

        <header className="peta__jenama" dir="ltr">
          <Permata />
          <div>
            <span>RAWI</span>
            <small>{t('peta.jejak')}</small>
          </div>
        </header>
        <div className="peta__alat">
          <button type="button" className="peta__bulat" onClick={() => panduan.current?.showModal()} aria-label={t('peta.panduan')} title={t('peta.panduan')}>
            <svg viewBox="0 0 24 24">
              <path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14" />
            </svg>
          </button>
          {document.fullscreenEnabled && !papan && (
            <button type="button" className="peta__bulat" onClick={penuhkan} aria-label={t(skrinPenuh ? 'peta.kecilkan' : 'peta.penuh')} title={t(skrinPenuh ? 'peta.kecilkan' : 'peta.penuh')}>
              <svg viewBox="0 0 24 24">
                <path d="M9 4H4V9M15 4H20V9M9 20H4V15M15 20H20V15" />
              </svg>
            </button>
          )}
          <button type="button" className="peta__bulat" onClick={keluar} aria-label={papan ? t('world.close') : t('heroSelect.back')} title={papan ? t('world.close') : t('heroSelect.back')}>
            <svg className="peta__balik" viewBox="0 0 24 24">
              <path d={papan ? 'M6 6 18 18M18 6 6 18' : 'M20 12H5M11 5l-7 7 7 7'} />
            </svg>
          </button>
        </div>

        <aside className="peta__plat">
          <div className="peta__logam">
            <div className="peta__dalam">
              <p className="peta__meta">
                {`0${nombor + 1} · ${t(`peta.wilayah.${b.wilayah}`)}`}
              </p>
              <div className="peta__anak-panah">
                <button type="button" onClick={() => alih(-1)} aria-label={t('peta.sebelum')}>
                  <svg className="peta__balik" viewBox="0 0 24 24">
                    <path d="m15 5-7 7 7 7" />
                  </svg>
                </button>
                <h1 aria-live="polite">{nama(kota)}</h1>
                <button type="button" onClick={() => alih(1)} aria-label={t('peta.seterus')}>
                  <svg className="peta__balik" viewBox="0 0 24 24">
                    <path d="m9 5 7 7-7 7" />
                  </svg>
                </button>
              </div>
              {!rtl && (
                <p className="peta__arab" lang="ar" dir="rtl">
                  {t(`world.cities.${kota}`, { lng: 'ar' })}
                </p>
              )}
              <p className="peta__di">{t(`peta.masjid.${kota}`)}</p>
              <p className="peta__imam">{t(`peta.imam.${kota}`)}</p>
              <p className="peta__letak">{t('peta.koordinat', { lat: b.lat.toFixed(4), lon: b.lon.toFixed(4) })}</p>
              <p className="peta__maju" data-siap={bil === 3}>
                {[0, 1, 2].map((i) => (
                  <i key={i} data-ada={i < bil} aria-hidden="true" />
                ))}
                <span>{bil === 3 ? t('world.travel.done') : t('world.travel.progress', { n: bil })}</span>
                {papan && kota === sini && <span>{t('world.travel.here')}</span>}
                {kota === OPTIONAL && <span>{t('world.travel.optional')}</span>}
              </p>
              {tolak?.sebab === 'gagal' && tolak.id === kota && (
                <p className="peta__sebab" role="alert">
                  {t('world.cityError')}
                </p>
              )}
              {tahu && !boleh ? (
                <p className="peta__sebab" key={tolak?.n} data-gegar={tolak ? tolak.n % 2 : undefined} role="status">
                  <Mangga />
                  <span>{sebab(kota)}</span>
                </p>
              ) : (
                <button type="button" className="peta__masuk" onClick={() => void masuk(kota)} aria-label={papan && kota === sini ? t('world.travel.stay') : t('peta.masukKe', { city: nama(kota) })} aria-busy={nanti || pergi !== null}>
                  {papan && kota === sini ? t('world.travel.stay') : tolak?.sebab === 'gagal' ? t('world.retry') : t('peta.masuk')}
                  <svg className="peta__balik" viewBox="0 0 24 24">
                    <path d="M2 12H22M15 5L22 12 15 19M8 9 11 12 8 15" />
                  </svg>
                </button>
              )}
              {tahu && !boleh && buka(kota) && (
                <button
                  type="button"
                  className="peta__masuk"
                  onClick={() => {
                    keluar()
                    setUpAccount('auth')
                  }}
                >
                  {t('auth.register')}
                </button>
              )}
            </div>
          </div>
        </aside>
      </main>
      <div className="peta__bingkai" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <Sudut key={i} />
        ))}
      </div>
      <div className="peta__tabir" data-ada={pergi !== null} role="status">
        {pergi && (
          <>
            <span>{t('peta.menuju')}</span>
            <strong>{nama(pergi)}</strong>
          </>
        )}
      </div>
      <dialog ref={panduan} className="peta__panduan" onClick={(e) => e.target === e.currentTarget && panduan.current?.close()}>
        <h2>{t('peta.tajuk')}</h2>
        <p>{t('peta.cara')}</p>
        <p>{t('peta.syarat')}</p>
        <small>{t('peta.nota')}</small>
        {PREVIEW && <small>{t('world.travel.preview')}</small>}
        <button type="button" className="peta__masuk" onClick={() => panduan.current?.close()}>
          {t('peta.tutup')}
        </button>
      </dialog>
    </section>
  )
}
