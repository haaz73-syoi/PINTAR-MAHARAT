/*
 * The box people speak in, after the owner's drawing of 28 Dec 2026 (RAWI-Dialog.html): parchment in a
 * brass and emerald frame along the foot of the screen, the speaker's portrait in an arch, their name on
 * a plate, the words written out one speech at a time; the owner's own RAWI logo and the city above on
 * one side, the task on the other. What is said, and what each button does, belongs to whoever opens it.
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlace } from '../../app/place'
import { covered, lessMotion } from '../../app/settings'
import './Dialog.css'

export interface Ucapan {
  kata: string
  /** The traveller's own words. */
  saya?: boolean
}
interface Orang {
  nama: string
  /** Their picture in public/dialog/orang; a thing (a bed, a desk) has none. */
  potret?: string
}
interface Props extends Orang {
  /** What they do, for somebody with a name of their own. */
  kerja?: string
  saya?: Orang
  /** Said one after another; what was heard before is not said again. */
  ucapan: Ucapan[]
  tugas?: { tajuk: string; arah: string } | null
  /** Under the last speech: what may be asked, goods, an explanation. */
  children?: ReactNode
  /** The buttons of the last speech. */
  aksi?: ReactNode
  tutup: () => void
}

/** One letter every 30 ms, but nobody waits longer than this for a long speech. */
const HURUF_MS = 30
const PALING_LAMA = 3000
const ARAB = /[\u0600-\u06ff]/

const BINTANG = 'M50 2 64 16 84 16 84 36 98 50 84 64 84 84 64 84 50 98 36 84 16 84 16 64 2 50 16 36 16 16 36 16Z'
const GERBANG = 'M4 144V65Q4 33 42 17L60 5 78 17Q116 33 116 65V144Z'

/** Shapes and metals the drawings below share. */
function Lukisan() {
  return (
    <svg className="dlg__lukisan" aria-hidden="true">
      <defs>
        <linearGradient id="dlg-loyang" x2=".8" y2="1">
          <stop stopColor="#905017" />
          <stop offset=".18" stopColor="#ffe59a" />
          <stop offset=".38" stopColor="#bc802e" />
          <stop offset=".54" stopColor="#fff2be" />
          <stop offset=".75" stopColor="#97551b" />
          <stop offset="1" stopColor="#ffe19b" />
        </linearGradient>
        <linearGradient id="dlg-hijau" x2=".3" y2="1">
          <stop stopColor="#296451" />
          <stop offset="1" stopColor="#051e18" />
        </linearGradient>
        <clipPath id="dlg-gerbang" clipPathUnits="objectBoundingBox">
          <path d="M0 1 V.44 Q0 .19 .34 .08 L.5 0 .66 .08 Q1 .19 1 .44 V1 Z" />
        </clipPath>
        <g id="dlg-kelopak" fill="none" stroke="currentColor" strokeWidth="2.5">
          <path d="M50 3 61 27 50 44 39 27Z M44 15 32 20 30 34 46 46 M56 15 68 20 70 34 54 46" />
        </g>
        <g id="dlg-bunga">
          {[0, 90, 180, 270].map((a) => (
            <use key={a} href="#dlg-kelopak" transform={`rotate(${a} 50 50)`} />
          ))}
          <circle cx="50" cy="50" r="7" fill="currentColor" />
        </g>
        <g id="dlg-penjuru" stroke="currentColor" fill="none" strokeWidth="2">
          <path d="M0 4H44L56 16V60M13 4L32 23H43V36L56 49 M0 9H36L51 24V60" />
          <path fill="currentColor" d="M4 17Q27 13 35 35Q29 28 18 29ZM43 48 35 40 41 34 47 40Z" />
        </g>
      </defs>
    </svg>
  )
}

/** The game's mark and the city: the word itself is the owner's logo, never typed. */
function Jenama() {
  const { t } = useTranslation()
  const place = usePlace((s) => s.place)
  return (
    <header className="dlg__jenama">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d={BINTANG} fill="#0e3d33" stroke="url(#dlg-loyang)" strokeWidth="3" />
        <use href="#dlg-bunga" transform="translate(8 8) scale(.84)" />
      </svg>
      <div>
        <span className="dlg__logo">
          <img src="/brand/rawi-logo.webp" alt="RAWI" draggable={false} />
        </span>
        <b>{t(`world.cities.${place}`)}</b>
      </div>
    </header>
  )
}

function Tugas({ tajuk, arah }: { tajuk: string; arah: string }) {
  // It lights up when the task changes while one is talking.
  const [asal] = useState(arah)
  return (
    <aside className="dlg__tugas" data-baharu={arah !== asal} key={arah}>
      <div className="dlg__plat">
        <div>
          <b>{tajuk}</b>
          <p aria-live="polite">{arah}</p>
        </div>
      </div>
      <svg className="dlg__lencana" viewBox="-2 -2 104 104" aria-hidden="true">
        <path d={BINTANG} fill="url(#dlg-hijau)" stroke="#321e0c" strokeWidth="6" />
        <path d={BINTANG} fill="none" stroke="url(#dlg-loyang)" strokeWidth="3.8" />
        <path d={BINTANG} transform="rotate(22.5 50 50) translate(9 9) scale(.82)" fill="#123c33" stroke="url(#dlg-loyang)" strokeWidth="2" />
        <circle cx="50" cy="50" r="30" fill="#291d12" stroke="#daa95b" strokeWidth="1.6" />
        <g stroke="url(#dlg-loyang)" strokeWidth="2.6" strokeLinejoin="round" fill="#693c1b">
          <path d="M27 39V65Q40 62 50 69Q60 62 73 65V39Z" />
          <path d="M31 34Q42 33 50 40Q58 33 69 34V60Q60 58 50 65Q40 58 31 60Z" fill="#f6da99" />
          <path d="M50 40V64M35 42 45 45M35 48 45 51M35 54 45 57M55 45 65 42M55 51 65 48M55 57 65 54" stroke="#865321" strokeWidth="1.7" />
        </g>
      </svg>
    </aside>
  )
}

function Potret({ id }: { id: string }) {
  return (
    <div className="dlg__potret" aria-hidden="true">
      <svg viewBox="0 0 120 148">
        <path d={GERBANG} fill="url(#dlg-hijau)" stroke="#351c08" strokeWidth="6" />
        <path d={GERBANG} fill="none" stroke="url(#dlg-loyang)" strokeWidth="3.5" />
      </svg>
      <div className="dlg__muka">
        <img key={id} src={`/dialog/orang/${id}.webp`} alt="" draggable={false} />
      </div>
      <svg viewBox="0 0 120 148">
        <path d={GERBANG} fill="none" transform="translate(6.5 6.5) scale(.89 .90)" stroke="url(#dlg-loyang)" strokeWidth="3" />
        <path d="M3 132H117V144H3Z" fill="url(#dlg-hijau)" stroke="url(#dlg-loyang)" strokeWidth="1.8" />
        <path d="M8 138H112" stroke="#d2a056" />
        <path d={BINTANG} transform="translate(51 129) scale(.18)" fill="#eeca7d" stroke="#80511a" strokeWidth="6" />
        <path d="M60 0 66 7 60 14 54 7Z" fill="#ffe093" stroke="#946127" />
      </svg>
    </div>
  )
}

/** Writes the words out in place: the whole speech is laid out from the start, so no line ever jumps. */
function useTulis(kata: string, segera: boolean) {
  const nampak = useRef<HTMLSpanElement>(null)
  const baki = useRef<HTMLSpanElement>(null)
  /** Letters (words, in Arabic, whose letters join) still to come: finishes them; false when there are none. */
  const siapkan = useRef<() => boolean>(() => false)
  useLayoutEffect(() => {
    const henti = ARAB.test(kata) ? [...kata.matchAll(/\s+|$/g)].map((q) => q.index) : null
    const lama = Math.min(PALING_LAMA, kata.length * HURUF_MS)
    let raf = 0
    const tulis = (n: number) => {
      const k = henti ? (henti.find((q) => q >= n) ?? kata.length) : Math.min(kata.length, Math.ceil(n))
      if (nampak.current) nampak.current.textContent = kata.slice(0, k)
      if (baki.current) baki.current.textContent = kata.slice(k)
      return k >= kata.length
    }
    const habis = () => {
      cancelAnimationFrame(raf)
      siapkan.current = () => false
      tulis(kata.length)
      return true
    }
    if (segera || lessMotion()) {
      habis()
      return
    }
    siapkan.current = habis
    const mula = performance.now()
    const jalan = () => {
      if (tulis(((performance.now() - mula) / lama) * kata.length)) siapkan.current = () => false
      else raf = requestAnimationFrame(jalan)
    }
    jalan()
    return () => cancelAnimationFrame(raf)
  }, [kata, segera])
  return { nampak, baki, siapkan }
}

export function Dialog({ nama, potret, kerja, saya, ucapan, tugas, children, aksi, tutup }: Props) {
  const { t } = useTranslation()
  const akar = useRef<HTMLElement>(null)
  // Which speech is up. After something is done here the words change: on to the first one not heard yet.
  const semua = ucapan.map((u) => u.kata)
  const kunci = semua.join('\n')
  const [letak, setLetak] = useState({ kunci, semua, i: 0, dengar: [] as string[], lama: false })
  const kini = ucapan[Math.min(letak.i, ucapan.length - 1)]
  if (letak.kunci !== kunci) {
    const dengar = [...letak.dengar, letak.semua[letak.i]]
    const i = semua.findIndex((q) => !dengar.includes(q))
    setLetak({ kunci, semua, i: i < 0 ? semua.length - 1 : i, dengar, lama: i < 0 })
  }
  const akhir = letak.i >= ucapan.length - 1
  const { nampak, baki, siapkan } = useTulis(kini.kata, letak.lama)

  /** Finishes the writing first; then on to the next speech. On the last one the choice is the player's. */
  const terus = () => {
    if (siapkan.current() || akhir) return
    setLetak((q) => ({ ...q, i: q.i + 1, dengar: [...q.dengar, q.semua[q.i]], lama: false }))
  }

  useEffect(() => {
    // The way on takes the focus, so Enter works at once; else the first thing that may be chosen.
    const el = akar.current
    ;(el?.querySelector<HTMLElement>('[data-utama]:not(:disabled)') ?? el?.querySelector<HTMLElement>('.dlg__bawah button:not(:disabled)') ?? el?.querySelector<HTMLElement>('.dlg__nav button'))?.focus({ preventScroll: true })
  }, [kunci, letak.i])
  // E, which began the talk, also goes on with it: to the next speech, and at the end the emerald way on
  // (never goods or an answer: those are chosen).
  useEffect(() => {
    const tekan = (e: globalThis.KeyboardEvent) => {
      if (e.code !== 'KeyE' || e.repeat || covered()) return
      if (akhir && !siapkan.current()) akar.current?.querySelector<HTMLElement>('.dlg__butang[data-utama]:not(:disabled)')?.click()
      else terus()
    }
    window.addEventListener('keydown', tekan)
    return () => window.removeEventListener('keydown', tekan)
  })
  /** A key held down chooses nothing, and the first press only finishes the words. */
  const kekunci = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    if (e.repeat || siapkan.current()) e.preventDefault()
  }

  const siapa: Orang = kini.saya && saya ? saya : { nama, potret }
  return (
    <section
      className="dlg"
      role="dialog"
      aria-modal="true"
      aria-label={nama}
      ref={akar}
      data-potret={!!siapa.potret}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => !(e.target as HTMLElement).closest('button, a, summary') && terus()}
      onKeyDownCapture={kekunci}
    >
      <Lukisan />
      <Jenama />
      {tugas && <Tugas {...tugas} />}
      <div className="dlg__kotak">
        <div className="dlg__bingkai" aria-hidden="true">
          <i>
            <i>
              <i>
                <svg viewBox="0 0 60 60">
                  <use href="#dlg-penjuru" />
                </svg>
                <svg viewBox="0 0 60 60">
                  <use href="#dlg-penjuru" />
                </svg>
              </i>
            </i>
          </i>
        </div>
        {siapa.potret && <Potret id={siapa.potret} />}
        <h2 className="dlg__nama">
          <span>
            {siapa.nama}
            {kerja && !kini.saya && <small>{kerja}</small>}
          </span>
        </h2>
        <button className="dlg__tutup" onClick={tutup} aria-label={t('world.close')} title={t('world.close')}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
        <div className="dlg__isi">
          <p className="dlg__kata">
            <span className="dlg__baca" aria-live="polite">
              {kini.kata}
            </span>
            <span ref={nampak} aria-hidden="true" />
            <span ref={baki} className="dlg__baki" aria-hidden="true" />
          </p>
          {akhir && children && <div className="dlg__bawah">{children}</div>}
        </div>
        <footer className="dlg__nav">
          <span className="dlg__garis" aria-hidden="true">
            <svg viewBox="0 0 100 20">
              <path d="M0 10H39M61 10H100 M14 10Q29 -3 43 10Q29 23 14 10 M86 10Q71 -3 57 10Q71 23 86 10" stroke="currentColor" strokeWidth="1.3" fill="none" />
              <use href="#dlg-bunga" transform="translate(40 0) scale(.2)" />
              <path d="M22 10 29 7 36 10 29 13ZM64 10 71 7 78 10 71 13Z" fill="currentColor" />
            </svg>
          </span>
          {akhir ? (
            (aksi ?? <Pilih onClick={tutup}>{t('world.close')}</Pilih>)
          ) : (
            <Pilih terus utama onClick={terus}>
              {t('world.next')}
            </Pilih>
          )}
        </footer>
      </div>
    </section>
  )
}

/** A button of the last speech. `utama`: the way on, in emerald; `terus`: on to the next speech, in plain ink. */
export function Pilih({ utama, terus, onClick, disabled, children }: { utama?: boolean; terus?: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button className="dlg__butang" data-utama={utama || undefined} data-terus={terus || undefined} onClick={onClick} disabled={disabled}>
      <span>{children}</span>
      {utama && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m3 4 8 8-8 8 M12 4l8 8-8 8" />
        </svg>
      )}
    </button>
  )
}

export interface Soalan {
  id: string
  label: string
  kecil?: string
  /** The next thing to do here. */
  kini?: boolean
  /** Done before: may be gone over again. */
  sudah?: boolean
  salah?: boolean
  disabled?: boolean
  onClick: () => void
}
/** What may be asked or answered, each on a strip of its own. */
export function Soalan({ senarai }: { senarai: Soalan[] }) {
  return (
    <div className="dlg__soalan" data-n={Math.min(senarai.length, 5)}>
      {senarai.map((q) => (
        <button key={q.id} data-utama={q.kini || undefined} data-sudah={q.sudah || undefined} data-salah={q.salah || undefined} disabled={q.disabled} onClick={q.onClick}>
          <b>{q.label}</b>
          {q.kecil && <small>{q.kecil}</small>}
        </button>
      ))}
    </div>
  )
}
