/* The journey on screen: the mission card, the prompt for what is within reach, and the panels it opens. */
import { Suspense, lazy, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlace } from '../../app/place'
import { useSetting } from '../../app/settings'
import { useBab1 } from '../../world/madinah/bab1/store'
import { hala } from '../../world/misi/alir'
import { has, missionsOf, tierOf } from '../../world/misi/keadaan'
import { useKandungan } from '../../world/misi/muat'
import { useMisi } from '../../world/misi/store'
import { bab1Belum, type Kad } from '../../world/misi/tanda'
import { Piece } from '../kit/Piece'
import { PetaKota } from '../peta/PetaKota'
import { Jaring } from './misi/Jaring'
import { arahOf, useM } from './misi/bahasa'

const Panel = lazy(() => import('./misi/Panel'))

/** Bab 1 and the missions share the card; while both are unfinished one can be laid aside for the other. */
export function TukarKad({ ke }: { ke: Kad }) {
  const { m, ada } = useM()
  const bab1 = useBab1(bab1Belum)
  const place = usePlace((s) => s.place)
  if (!bab1 || place !== 'madinah' || !ada('ui.tukarKe')) return null
  const label = m(`ui.tukarKe.${ke}`)
  return (
    <button className="quest__swap" onClick={() => useMisi.getState().setKad(ke)} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 8.500h13M13.500 4.500l4 4-4 4M20 15.500H7M10.500 11.500l-4 4 4 4" />
      </svg>
    </button>
  )
}

/** City, mission and tier; one thing to do; one count; and Bayyinah, who tells the way. */
export function MisiKad() {
  const { t } = useTranslation()
  const M = useM()
  const { m, ada } = M
  const place = usePlace((s) => s.place)
  const state = useMisi((s) => s.state)
  const status = useMisi((s) => s.status)
  const reading = useMisi((s) => s.panel !== null)
  const other = useBab1((s) => s.panel !== null)
  const kandungan = useKandungan((s) => s.misi)
  const hints = useSetting('hints')
  const iring = useMisi((s) => s.iring)
  if ((status !== 'ready' && status !== 'local') || !ada('ui.bayyinah')) return null
  const kota = t(`world.cities.${place}`)
  const depan = hala(state, kandungan, place)
  const semua = missionsOf(place)
  // Its words are still on their way.
  if (depan ? !ada(`${depan.misi}.tajuk`) : semua.some((id) => !state.done.includes(id))) return null
  const nota = depan ? (['a', 'b'] as const).filter((l) => has(state, depan.misi, l)).length : 0
  const [ada2, jumlah] = !depan ? [3, 3] : [nota, 2]
  const kira = depan ? m('ui.notaKe', { n: nota }) : m('ui.kotaTamat')
  return (
    <section className="quest quest--misi ticket" aria-label={m('ui.bayyinah')} data-panel={reading || other}>
      <header>
        <Piece name="kitab-emas" />
        <h3 className="gilt">{depan ? m(`${depan.misi}.tajuk`) : kota}</h3>
        <TukarKad ke="bab1" />
      </header>
      <p className="quest__small">{depan ? `${kota} · ${m('ui.misiKe', { n: tierOf(depan.misi) })} · ${m(`ui.aras.${tierOf(depan.misi)}`)}` : m('ui.kotaTamat')}</p>
      <p className="quest__goal" aria-live="polite">
        {iring && depan?.langkah === 'b' ? m(iring.tunggu ? 'ui.iringTunggu' : 'ui.iringJalan', { n: iring.n, semua: iring.semua }) : depan ? arahOf(M, depan.misi, depan.langkah, depan.pesan) : m('ui.mulaJalan')}
      </p>
      <span className="capsule capsule--gold" role="meter" aria-label={kira} aria-valuemin={0} aria-valuemax={jumlah} aria-valuenow={ada2} title={kira}>
        <i style={{ '--v': ada2 / jumlah } as CSSProperties} />
      </span>
      {depan && <p className="quest__count">{kira}</p>}
      {depan && hints && (
        <button className="badge quest__hint" onClick={() => useMisi.getState().open({ kind: 'bayyinah' })}>
          {m('ui.bayyinah')}
          <kbd>H</kbd>
        </button>
      )}
    </section>
  )
}

const RUPA: Record<string, string> = { papan: 'gulungan', orang: 'gulungan', guru: 'kitab-emas', sejarah: 'kitab' }

/** "E Talk to the date seller" on a keyboard; a round button on a touch screen. */
export function MisiPrompt({ touch }: { touch: boolean }) {
  const { t } = useTranslation()
  const M = useM()
  const prompt = useMisi((s) => s.prompt)
  const show = prompt !== null
  const [jenis, siapa] = (prompt ?? '').split(':')
  const label = jenis === 'orang' || jenis === 'guru' ? M.m('ui.cakap', { siapa: M.siapa(siapa) }) : jenis === 'sejarah' ? M.m('ui.bacaSejarah') : t('world.travel.prompt')
  const pendek = jenis === 'orang' || jenis === 'guru' ? M.m('ui.cakapPendek') : jenis === 'sejarah' ? M.m('ui.bacaPendek') : t('world.travel.touch')
  if (touch)
    return (
      <button
        className="world__door"
        data-show={show}
        tabIndex={show ? 0 : -1}
        aria-hidden={!show}
        aria-label={label}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => prompt && useMisi.getState().use(prompt)}
      >
        <Piece name={RUPA[jenis] ?? 'gulungan'} className="world__door-art" />
        <span>{pendek}</span>
      </button>
    )
  return (
    <p className="world__door-tag" data-show={show} role="status">
      <kbd>E</kbd>
      <span>{label}</span>
    </p>
  )
}

/** The page could not be fetched: say so, and let the player go on. */
function PanelGagal() {
  const { t } = useTranslation()
  return (
    <div className="world__problem" role="alertdialog" aria-label={t('world.pageError')} onPointerDown={(e) => e.stopPropagation()}>
      <p>{t('world.pageError')}</p>
      <div>
        <button className="world__chip" onClick={() => window.location.reload()} autoFocus>
          {t('world.retry')}
        </button>
        <button className="world__chip" onClick={useMisi.getState().close}>
          {t('world.close')}
        </button>
      </div>
    </div>
  )
}

export function MisiPanels() {
  const panel = useMisi((s) => s.panel)
  if (!panel) return null
  if (panel.kind === 'rantau') return <PetaKota papan />
  return (
    <Jaring key={panel.kind} ganti={<PanelGagal />}>
      <Suspense fallback={null}>
        <Panel panel={panel} />
      </Suspense>
    </Jaring>
  )
}
