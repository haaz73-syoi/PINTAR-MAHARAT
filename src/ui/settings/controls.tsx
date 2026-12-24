/*
 * The controls of the Tetapan screen: engraved sliders, enamel switches, plates to choose from.
 * Under the gold lie the browser's own controls, so keys, touch and screen readers work as anywhere.
 */
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettings, type Settings, type VolumeId } from '../../app/settings'
import { tap } from '../../audio/mixer'
import { Piece } from '../kit/Piece'
import { useAbout } from './about'

export function Section({ title, children, plain }: { title: string; children: ReactNode; plain?: boolean }) {
  const id = useId()
  return (
    <section className="section" aria-labelledby={id} data-plain={plain}>
      <h3 id={id}>
        <Piece name="khatam" />
        <span>{title}</span>
      </h3>
      {children}
    </section>
  )
}

export function Slider(p: { value: number; min?: number; max?: number; step?: number; label: string; text?: string; muted?: boolean; onChange: (v: number) => void; onEnd?: () => void }) {
  const { min = 0, max = 100, step = 1 } = p
  // While a finger drags it the knob is under the finger; from the keys or a click it glides.
  const [held, setHeld] = useState(false)
  return (
    <span className="slider" data-held={held} data-muted={p.muted} style={{ '--v': (p.value - min) / (max - min) } as CSSProperties}>
      <span className="slider__groove" aria-hidden="true">
        <i />
      </span>
      <Piece name="tombol" className="slider__knob" />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={p.value}
        aria-label={p.label}
        aria-valuetext={p.text}
        onChange={(e) => p.onChange(Number(e.target.value))}
        onPointerMove={(e) => e.buttons > 0 && setHeld(true)}
        onPointerUp={() => {
          setHeld(false)
          p.onEnd?.()
        }}
        onPointerCancel={() => setHeld(false)}
        onKeyUp={(e) => /^(Arrow|Page|Home|End)/.test(e.key) && p.onEnd?.()}
      />
    </span>
  )
}

/** A row that is one long switch: the whole of it can be pressed. */
export function SwitchRow({ on, name, label, onChange }: { on: boolean; name: string; label: string; onChange: (on: boolean) => void }) {
  const { t } = useTranslation()
  return (
    <button type="button" className="row row--switch" role="switch" aria-checked={on} onClick={() => onChange(!on)} {...useAbout(name)}>
      <span className="row__label">{label}</span>
      <Case on={on} word={t(on ? 'settings.on' : 'settings.off')} />
    </button>
  )
}

/** The switch itself: emerald enamel and a star when on, bare leather when off. */
export function Case({ on, word }: { on: boolean; word: string }) {
  return (
    <span className="switch" data-set={on} aria-hidden="true">
      <span className="switch__word">{word}</span>
      <span className="switch__case">
        <Piece name="khatam" />
        <Piece name="tombol" className="switch__knob" />
      </span>
    </span>
  )
}

type Flag = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

/** A yes-or-no setting. */
export function Toggle({ of }: { of: Flag }) {
  const { t } = useTranslation()
  const on = useSettings((s) => s.now[of])
  return <SwitchRow on={on} name={`item.${of}`} label={t(`settings.item.${of}.label`)} onChange={(v) => useSettings.getState().change({ [of]: v })} />
}

/** The settings with a few answers, in the order they are shown. */
const ANSWERS = {
  quality: ['auto', 'high', 'low'],
  sharp: ['auto', 'plain', 'fine'],
  time: ['auto', 'day', 'dusk', 'night'],
} as const

/** A setting with a few answers, side by side. */
export function Choice({ of }: { of: keyof typeof ANSWERS }) {
  const { t } = useTranslation()
  const value = useSettings((s) => s.now[of])
  const label = t(`settings.item.${of}.label`)
  const answers = ANSWERS[of].map((a): [string, string] => [a, t(`settings.item.${of}.${a}` as 'settings.item.time.day')])
  return (
    <div className="row" {...useAbout(`item.${of}`)}>
      <span className="row__label">{label}</span>
      <Plates label={label} value={value} answers={answers} onChange={(a) => useSettings.getState().change({ [of]: a })} />
    </div>
  )
}

export function Plates<T extends string>({ label, value, answers, onChange }: { label: string; value: T; answers: [T, string][]; onChange: (v: T) => void }) {
  const name = useId()
  return (
    <span className="plates" role="radiogroup" aria-label={label}>
      {answers.map(([v, word]) => (
        <label key={v} data-on={v === value}>
          <input type="radio" name={name} checked={v === value} onChange={() => onChange(v)} />
          <span>{word}</span>
        </label>
      ))}
    </span>
  )
}

/** A setting measured in percent. */
export function Measure({ of, min, max, step = 5 }: { of: 'look' | 'hudSize' | 'hudAlpha'; min: number; max: number; step?: number }) {
  const { t } = useTranslation()
  const value = useSettings((s) => s.now[of])
  const label = t(`settings.item.${of}.label`)
  return (
    <div className="row row--measure" {...useAbout(`item.${of}`)}>
      <span className="row__label">{label}</span>
      <Slider value={value} min={min} max={max} step={step} label={label} text={`${value}%`} onChange={(v) => useSettings.getState().change({ [of]: v })} />
      <output className="row__value">{value}%</output>
    </div>
  )
}

/** One fader of the sound desk: its speaker, its slider, its percent and its own mute. */
export function Volume({ of }: { of: VolumeId }) {
  const { t } = useTranslation()
  const value = useSettings((s) => s.now.volume[of])
  const muted = useSettings((s) => s.now.muted[of])
  const name = t(`settings.volume.${of}.label`)
  const change = (patch: { volume?: number; muted?: boolean }) => {
    const { now, change } = useSettings.getState()
    change({ volume: { ...now.volume, [of]: patch.volume ?? now.volume[of] }, muted: { ...now.muted, [of]: patch.muted ?? now.muted[of] } })
  }
  return (
    <div className="row row--volume" data-main={of === 'main'} {...useAbout(`volume.${of}`)}>
      <Piece name="k-suara" className="row__icon" />
      <span className="row__label">{name}</span>
      {/* Moving a silenced fader lets it be heard again. */}
      <Slider value={value} label={name} text={`${value}%`} muted={muted} onChange={(volume) => change({ volume, muted: false })} onEnd={() => (of === 'ui' || of === 'main') && tap()} />
      <output className="row__value" data-muted={muted}>
        {value}%
      </output>
      <button type="button" className="mute" aria-pressed={muted} aria-label={t(muted ? 'settings.unmute' : 'settings.mute', { name })} title={t(muted ? 'settings.unmute' : 'settings.mute', { name })} onClick={() => change({ muted: !muted })}>
        <Piece name={muted ? 'k-senyap' : 'k-suara'} />
      </button>
    </div>
  )
}

/** A list that drops down from a plate. */
export function Picker<T extends string>({ label, value, answers, onChange }: { label: string; value: T; answers: { id: T; word: string; side?: string }[]; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const plate = useRef<HTMLButtonElement>(null)
  const id = useId()

  useEffect(() => {
    if (open) list.current?.focus({ preventScroll: true })
  }, [open])

  const show = () => {
    setAt(Math.max(0, answers.findIndex((a) => a.id === value)))
    setOpen(true)
  }
  const shut = () => {
    setOpen(false)
    plate.current?.focus({ preventScroll: true })
  }
  const choose = (i: number) => {
    onChange(answers[i].id)
    shut()
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const go = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: answers.length - 1 }[e.key]
    if (go !== undefined) setAt((go + answers.length) % answers.length)
    else if (e.key === 'Enter' || e.key === ' ') choose(at)
    else if (e.key === 'Escape') shut()
    else return
    // The list has used the key: it must not reach the screen behind it.
    e.preventDefault()
    e.nativeEvent.stopImmediatePropagation()
  }

  return (
    <div className="picker" ref={box} onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)}>
      <button ref={plate} type="button" className="picker__plate" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => (open ? shut() : show())}>
        <span>{label}</span>
        <Piece name="k-pilih" />
      </button>
      {open && (
        <ul ref={list} id={id} className="picker__list" role="listbox" tabIndex={-1} aria-label={label} aria-activedescendant={`${id}-${at}`} onKeyDown={onKeyDown}>
          {answers.map((a, i) => (
            <li key={a.id} id={`${id}-${i}`} role="option" aria-selected={a.id === value} data-at={i === at} onPointerEnter={() => setAt(i)} onClick={() => choose(i)}>
              <Piece name="k-betul" />
              <span>{a.word}</span>
              <bdi>{a.side}</bdi>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
