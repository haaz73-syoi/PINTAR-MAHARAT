import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../app/store'
import type { HeroId } from '../../firebase/heroes'
import { Muka } from '../kit/Muka'
import { Piece } from '../kit/Piece'
import '../kit/kit.css'
import './Prologue.css'

/**
 * A character's opening story, one scene at a time. Each scene is text
 * for now; a painting or a short film can take its place later.
 */
export function Prologue({ hero }: { hero: HeroId }) {
  const { t } = useTranslation()
  const scenes = t(`hero.${hero}.prologue`, { returnObjects: true }) as string[]
  const [n, setN] = useState(0)
  const last = n >= scenes.length - 1

  const begin = () => useAppStore.getState().showPeta()
  const next = () => (last ? begin() : setN(n + 1))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') begin()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className={'prologue kit prologue--' + hero}>
      <div className="prologue__glow" aria-hidden="true" />
      <header className="prologue__top">
        <span className="prologue__label">{t('prologue.fiction')}</span>
        <button className="foot-button prologue__skip" onClick={begin}>{t('prologue.skip')}</button>
      </header>

      <section className="prologue__body" aria-live="polite">
        <Muka hero={hero} className="prologue__face" />
        <p className="prologue__who">{t(`hero.${hero}.name`)} · {t(`hero.${hero}.place`)}</p>
        <Piece name="pembahagi" className="prologue__rule" />
        <p key={n} className="prologue__text">{scenes[n]}</p>
      </section>

      <footer className="prologue__bottom">
        <ol className="prologue__dots" aria-label={t('prologue.scene', { n: n + 1, total: scenes.length })}>
          {scenes.map((_, i) => (
            <li key={i} className={i === n ? 'is-on' : i < n ? 'is-past' : ''} />
          ))}
        </ol>
        <button className="foot-button foot-button--main prologue__next" onClick={next} autoFocus>
          {t(last ? 'prologue.begin' : 'prologue.next')}
        </button>
      </footer>
    </div>
  )
}
