/* The journey on screen: the prompt for what is within reach, and the panels it opens. */
import { useTranslation } from 'react-i18next'
import { useMisi } from '../../world/misi/store'
import { Piece } from '../kit/Piece'
import { Rantau } from './Rantau'

/** "E Open the travel map" on a keyboard; a round button on a touch screen. */
export function MisiPrompt({ touch }: { touch: boolean }) {
  const { t } = useTranslation()
  const prompt = useMisi((s) => s.prompt)
  const show = prompt !== null
  const label = t('world.travel.prompt')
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
        <Piece name="gulungan" className="world__door-art" />
        <span>{t('world.travel.touch')}</span>
      </button>
    )
  return (
    <p className="world__door-tag" data-show={show} role="status">
      <kbd>E</kbd>
      <span>{label}</span>
    </p>
  )
}

export function MisiPanels() {
  const panel = useMisi((s) => s.panel)
  if (panel?.kind === 'rantau') return <Rantau />
  return null
}
