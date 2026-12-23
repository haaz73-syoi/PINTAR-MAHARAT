import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { input } from '../../world/madinah/input'
import { RACKS, useShoes } from '../../world/madinah/shoes'
import { ShoeIcon } from '../icons'

/** At a numbered rack: "E Take off shoes · rack 5", or a round button on a touch screen. */
export function ShoePrompt({ touch }: { touch: boolean }) {
  const { t } = useTranslation()
  const prompt = useShoes((s) => s.prompt)
  const mine = useShoes((s) => s.storedIn)
  const act = prompt !== null && prompt.action !== 'other'
  const label = prompt
    ? prompt.action === 'other'
      ? t('world.shoes.other', { no: prompt.no, mine })
      : t(prompt.action === 'off' ? 'world.shoes.takeOff' : 'world.shoes.putOn', { no: prompt.no })
    : ''
  return (
    <>
      {touch && (
        <button
          className="world__door"
          data-show={act}
          tabIndex={act ? 0 : -1}
          aria-hidden={!act}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            input.interact = true
          }}
        >
          <ShoeIcon />
          <span>{t(prompt?.action === 'on' ? 'world.shoes.on' : 'world.shoes.off')}</span>
        </button>
      )}
      <p className="world__door-tag" data-show={prompt !== null} data-plain={touch || !act} role="status">
        {!touch && act && <kbd>E</kbd>}
        <span>{label}</span>
      </p>
    </>
  )
}

/** Which rack the player's shoes are in, for as long as they are there. */
export function ShoeChip() {
  const { t } = useTranslation()
  const no = useShoes((s) => s.storedIn)
  if (no === null) return null
  return (
    <span className="world__chip world__shoes" role="status">
      <ShoeIcon />
      <span>{t('world.shoes.chip', { no })}</span>
    </span>
  )
}

/** Short words about shoes, shown for a few seconds. */
export function ShoeNotice() {
  const { t } = useTranslation()
  const notice = useShoes((s) => s.notice)
  const no = useShoes((s) => s.storedIn)
  const [doneAt, setDoneAt] = useState(0)
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setDoneAt(notice.at), 3600)
    return () => window.clearTimeout(id)
  }, [notice])
  const gate = RACKS.find((r) => r.no === no)?.gate
  const key = notice?.key === 'left' && gate ? 'leftGate' : notice?.key
  return (
    <div className="world__toast world__notice" data-show={notice !== null && notice.at !== doneAt} role="status">
      <ShoeIcon />
      <span>{key ? t(`world.shoes.notice.${key}`, { no, gate: gate ? t(`world.gate.${gate}`) : '' }) : ''}</span>
    </div>
  )
}
