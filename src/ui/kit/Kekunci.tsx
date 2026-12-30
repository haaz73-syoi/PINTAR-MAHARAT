import { useTranslation } from 'react-i18next'
import { useTouch } from './sentuh'
import './Kekunci.css'

/** What is done, and how: [the keys, or the words for a movement of the hand, what it does]. */
const KEYS: [string[] | string, string][] = [
  ['arrows', 'walk'],
  [['Shift'], 'run'],
  ['dragMouse', 'look'],
  ['wheel', 'zoom'],
  [['E'], 'act'],
  [['M'], 'map'],
  [['1', '2', '3', '4', '5'], 'quick'],
  [['B'], 'bag'],
  [['K'], 'book'],
  [['T'], 'tasks'],
  [['H'], 'hint'],
  [['Esc'], 'settings'],
]
const TOUCHES: [string, string][] = [
  ['stick', 'walk'],
  ['runButton', 'run'],
  ['dragFinger', 'look'],
  ['pinch', 'zoom'],
  ['actButton', 'act'],
  ['tapMap', 'map'],
  ['tapSlot', 'quick'],
]

/** Every control of this device. "How to play" and Tetapan show this one list, so they cannot disagree. */
export function Kekunci() {
  const { t } = useTranslation()
  const touch = useTouch()
  return (
    <dl className="keys">
      {(touch ? TOUCHES : KEYS).map(([how, what]) => (
        <div key={what}>
          <dt>{t(`settings.key.${what}`)}</dt>
          <dd>{typeof how === 'string' ? t(`settings.key.${how}`) : how.map((k) => <kbd key={k} className="badge">{k}</kbd>)}</dd>
        </div>
      ))}
    </dl>
  )
}
