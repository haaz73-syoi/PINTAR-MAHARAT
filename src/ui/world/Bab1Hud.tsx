/*
 * Bab 1 on screen: money, energy and the one task while walking; the E / tap prompt; short
 * messages; and the panels (talk, shops, halaqah, writing desk, Timeline, Book). Every panel
 * works with the keyboard (Tab, Enter, Esc) and by touch, and gives movement back on closing.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { CLUES, FIRST_NOTE, FIRST_QUESTION, NOTES } from '../../world/madinah/bab1/content'
import { inHand, objective, timeline, type TargetId } from '../../world/madinah/bab1/plan'
import * as R from '../../world/madinah/bab1/state'
import { activeHint, useBab1, type Panel } from '../../world/madinah/bab1/store'
import { useWorldReady } from '../../world/madinah/ready'
import { BookIcon, CloseIcon, DoorIcon, MapIcon, UserIcon } from '../icons'
import './Bab1Hud.css'

const PEOPLE: TargetId[] = ['penjaga', 'tuan', 'kain', 'manuskrip', 'kurma', 'guru']

/* ---------------------------------------------------------------- walking */

function Coin() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="currentColor" opacity="0.9" />
      <circle cx="12" cy="12" r="5.6" fill="none" stroke="#3b2414" strokeWidth="1.3" opacity="0.55" />
    </svg>
  )
}

function Bolt() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <path d="M13.2 2.8 5.6 13.4h5.6l-1.4 7.8 7.6-10.6h-5.6z" fill="currentColor" />
    </svg>
  )
}

/** Money, energy, the day, the one task, what is in hand, and the three panel buttons. */
export function Bab1Card() {
  const { t } = useTranslation()
  const status = useBab1((s) => s.status)
  const state = useBab1((s) => s.state)
  const panel = useBab1((s) => s.panel)
  const hint = useBab1((s) => activeHint(s).level)
  const { open, close, nextHint } = useBab1.getState()
  if (status !== 'ready' && status !== 'local') return null
  const goal = objective(state)
  const held = inHand(state)
  const toggle = (p: Exclude<Panel, null>) => (panel === p ? close() : open(p))
  return (
    <section className="b1card" aria-label={t('bab1.goalLabel')} data-panel={panel !== null}>
      <div className="b1card__stats">
        <span className="b1card__money" title={t('bab1.dinar', { n: state.dinar })}>
          <Coin />
          <b>{state.dinar}</b>
          <span className="b1card__unit">{t('bab1.dinar', { n: '' }).trim()}</span>
        </span>
        <span className="b1card__energy" title={`${t('bab1.energy')} ${state.energy}/100`}>
          <Bolt />
          <span className="b1card__bar" role="meter" aria-label={t('bab1.energy')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.energy}>
            <span style={{ transform: `scaleX(${state.energy / 100})` }} data-low={state.energy <= 20} />
          </span>
          <b>{state.energy}</b>
        </span>
        <span className="b1card__day">{t('bab1.day', { n: state.day })}</span>
      </div>
      <p className="b1card__goal" aria-live="polite">
        <span className="b1card__diamond" aria-hidden="true" />
        <span>
          {goal ? t(`bab1.goal.${goal.key}`, { price: R.PRICE.sewa }) : t('bab1.goal.finished')}
          {goal && (
            <span className="b1card__count">
              {' '}
              <bdi>
                ({goal.done}/{goal.total})
              </bdi>
            </span>
          )}
        </span>
      </p>
      {held && <p className="b1card__hand">{t(`bab1.hand.${held}`)}</p>}
      <div className="b1card__tools">
        {goal && (
          <button className="b1btn" onClick={nextHint} aria-pressed={hint > 0} title={hint ? t(`bab1.hintLevel.${hint}`) : t('bab1.hint')}>
            <MapIcon />
            <span>{hint ? t(`bab1.hintLevel.${hint}`) : t('bab1.hint')}</span>
            <kbd>H</kbd>
          </button>
        )}
        <button className="b1btn" onClick={() => toggle('timeline')} aria-pressed={panel === 'timeline'}>
          <ClockLine />
          <span>{t('bab1.timeline')}</span>
          <kbd>T</kbd>
        </button>
        <button className="b1btn" onClick={() => toggle('kitab')} aria-pressed={panel === 'kitab'}>
          <BookIcon />
          <span>{t('bab1.kitab')}</span>
          <kbd>K</kbd>
        </button>
      </div>
    </section>
  )
}

function ClockLine() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true">
      <path d="M5 6h14M5 12h14M5 18h9" />
      <circle cx="5" cy="6" r="0.6" fill="currentColor" />
    </svg>
  )
}

/**
 * What to call someone: a person with a name of their own (Salim) is shown by name, with what
 * they do (date seller) under it; anyone else by what they do.
 */
function personTitle(t: TFunction, id: string): { name: string; role?: string } {
  const own = `bab1.personName.${id}`
  return t(own, { defaultValue: '' }) ? { name: t(own), role: t(`bab1.name.${id}`) } : { name: t(`bab1.name.${id}`) }
}

/** "E Talk to the host" on a keyboard; a round Talk / Use button on a touch screen. */
export function Bab1Prompt({ touch }: { touch: boolean }) {
  const { t } = useTranslation()
  const prompt = useBab1((s) => s.prompt)
  const panel = useBab1((s) => s.panel)
  const show = prompt !== null && panel === null
  const person = prompt !== null && PEOPLE.includes(prompt)
  const who = prompt && person ? personTitle(t, prompt) : null
  const label = prompt ? (who ? t('bab1.prompt.talk', { name: who.name }) : t(`bab1.prompt.${prompt}`)) : ''
  // A person with a name of their own: the name on the first line, what they do under it.
  const text = (
    <span>
      {label}
      {who?.role && <small>{who.role}</small>}
    </span>
  )
  if (touch) {
    return (
      <>
        <button
          className="world__door"
          data-show={show}
          tabIndex={show ? 0 : -1}
          aria-hidden={!show}
          aria-label={label}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => prompt && useBab1.getState().interact(prompt)}
        >
          {person ? <UserIcon /> : <DoorIcon />}
          <span>{person ? t('bab1.touch.talk') : t('bab1.touch.use')}</span>
        </button>
        <p className="world__door-tag b1tag" data-show={show} role="status">
          {text}
        </p>
      </>
    )
  }
  return (
    <p className="world__door-tag b1tag" data-show={show} role="status">
      <kbd>E</kbd>
      {text}
    </p>
  )
}

/** Short messages: gold for something done, red-brown for a reason it cannot happen. */
export function Bab1Toast() {
  const { t } = useTranslation()
  const toast = useBab1((s) => s.toast)
  const [doneAt, setDoneAt] = useState(0)
  useEffect(() => {
    if (!toast) return
    // Said on arriving (the loading screen is still fading): kept up longer.
    const id = window.setTimeout(() => setDoneAt(toast.at), toast.key.startsWith('arrive.') ? 6000 : toast.tone === 'bad' ? 3600 : 2800)
    return () => window.clearTimeout(id)
  }, [toast])
  const show = toast !== null && toast.at !== doneAt
  return (
    <div className="b1toast" data-show={show} data-tone={toast?.tone} role="status" aria-live="polite">
      {toast ? t(`bab1.${toast.key}`, toast.params ?? {}) : ''}
    </div>
  )
}

/** Going to sleep: the screen darkens and the new day's number shows. */
export function SleepFade() {
  const { t } = useTranslation()
  const at = useBab1((s) => s.sleptAt)
  const day = useBab1((s) => s.state.day)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!at) return
    const id = window.setTimeout(() => setShown(at), 2600)
    return () => window.clearTimeout(id)
  }, [at])
  if (!at || shown === at) return null
  return (
    <div className="b1sleep" aria-hidden="true">
      <p>{t('bab1.day', { n: day })}</p>
    </div>
  )
}

/* ---------------------------------------------------------------- panels */

function Sheet({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const close = useBab1((s) => s.close)
  useEffect(() => {
    // The first button (or the panel) takes the focus, so Tab and Enter work at once.
    const first = ref.current?.querySelector<HTMLElement>('.b1panel__body button:not([disabled])')
    ;(first ?? ref.current)?.focus()
  }, [title])
  return (
    <div className="b1panel" role="dialog" aria-modal="true" aria-label={title} onPointerDown={(e) => e.stopPropagation()}>
      <div className="b1panel__sheet" ref={ref} tabIndex={-1}>
        <header className="b1panel__head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="world__chip" onClick={close} aria-label={t('bab1.close')}>
            <CloseIcon />
            <span>{t('bab1.close')}</span>
          </button>
        </header>
        <div className="b1panel__body">{children}</div>
      </div>
    </div>
  )
}

function Line({ children }: { children: ReactNode }) {
  return <p className="b1line">{children}</p>
}

function Action({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="b1action" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}

function Money() {
  const { t } = useTranslation()
  const dinar = useBab1((s) => s.state.dinar)
  return (
    <p className="b1money">
      <Coin /> {t('bab1.shop.youHave', { n: dinar })}
    </p>
  )
}

/** A stall's goods: name, price, stock or owned, and a buy button. */
function Goods({ items }: { items: (R.ItemId | 'dakwat')[] }) {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  return (
    <ul className="b1goods">
      {items.map((id) => {
        const name = t(`bab1.item.${id}`, { n: R.INK_MAX })
        const price = R.PRICE[id]
        const owned = id !== 'dakwat' && R.has(state, id)
        const inkNote = id === 'dakwat' ? (R.has(state, 'pena') ? t('bab1.shop.ink', { n: state.ink, max: R.INK_MAX }) : t('bab1.book.noPen')) : null
        return (
          <li key={id} data-owned={owned}>
            <span className="b1goods__name">
              <b>{name}</b>
              <small>{owned ? t('bab1.shop.owned') : (inkNote ?? t('bab1.shop.stock'))}</small>
            </span>
            <span className="b1goods__price">{t('bab1.shop.price', { n: price })}</span>
            <button
              className="b1action b1action--small"
              disabled={owned}
              onClick={() =>
                id === 'dakwat'
                  ? act(R.refillInk, 'refilled')
                  : act((s) => R.buy(s, id), 'bought', { item: name })
              }
            >
              {owned ? t('bab1.shop.owned') : id === 'dakwat' ? t('bab1.shop.refill') : t('bab1.shop.buy')}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** A clue told at a stall: anyone may listen (no book or pen needed). */
function ClueBox({ from }: { from: 'manuskrip' | 'kurma' }) {
  const { t } = useTranslation()
  const heard = useBab1((s) => s.state.heard)
  const act = useBab1((s) => s.act)
  const clue = CLUES.find((c) => c.from === from)
  if (!clue) return null
  const done = heard.includes(clue.id)
  return (
    <div className="b1clue">
      {done ? <Line>{t(`bab1.content.${clue.id}.text`)}</Line> : null}
      <Action disabled={done} onClick={() => act((s) => R.hear(s, clue.id), 'heard')}>
        {done ? t('bab1.heard') : t('bab1.listen')}
      </Action>
    </div>
  )
}

function Keeper() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  const told = state.flags.includes('hint')
  return (
    <>
      <Line>{t('bab1.say.penjaga.hello')}</Line>
      {told ? (
        <>
          <Line>{t('bab1.say.penjaga.hint', { price: R.PRICE.sewa })}</Line>
          <Line>{t('bab1.say.penjaga.sack')}</Line>
        </>
      ) : (
        <Action onClick={() => act(R.askCaravan, 'hint')}>{t('bab1.say.penjaga.ask')}</Action>
      )}
    </>
  )
}

function Host() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  const [confirm, setConfirm] = useState(false)
  const goal = objective(state)
  const rentRow = R.rented(state) ? (
    <Line>{t('bab1.say.tuan.rented')}</Line>
  ) : confirm ? (
    <div className="b1confirm">
      <Line>{t('bab1.say.tuan.rentConfirm', { price: R.PRICE.sewa, have: state.dinar })}</Line>
      <div className="b1row">
        <Action
          onClick={() => {
            if (act(R.rentRoom, 'rented')) setConfirm(false)
          }}
        >
          {t('bab1.say.tuan.rentYes')}
        </Action>
        <Action onClick={() => setConfirm(false)}>{t('bab1.cancel')}</Action>
      </div>
    </div>
  ) : (
    <>
      <Line>{t('bab1.say.tuan.rentOffer', { price: R.PRICE.sewa })}</Line>
      <Action onClick={() => setConfirm(true)}>
        {t('bab1.say.tuan.rent')} · {t('bab1.shop.price', { n: R.PRICE.sewa })}
      </Action>
    </>
  )
  return (
    <>
      <Line>{t('bab1.say.tuan.hello')}</Line>
      {state.water === 'none' && (
        <>
          <Line>{t('bab1.say.tuan.offer', { n: R.WAGE.air, price: R.PRICE.sewa })}</Line>
          <Action onClick={() => act(R.acceptWaterJob, 'accepted')}>{t('bab1.say.tuan.accept')}</Action>
        </>
      )}
      {['offered', 'borrowed', 'full', 'poured'].includes(state.water) && goal && (
        <Line>{t('bab1.say.tuan.working', { goal: t(`bab1.goal.${goal.key}`, { price: R.PRICE.sewa }) })}</Line>
      )}
      {state.water === 'returned' && (
        <>
          <Line>{t('bab1.say.tuan.claimLine')}</Line>
          <Action onClick={() => act(R.claimWaterWage, 'paid', { n: R.WAGE.air })}>{t('bab1.say.tuan.claim', { n: R.WAGE.air })}</Action>
        </>
      )}
      {state.water === 'paid' && <Line>{t('bab1.say.tuan.paid')}</Line>}
      {state.water === 'paid' || state.dinar >= R.PRICE.sewa || R.rented(state) ? rentRow : null}
      <Money />
    </>
  )
}

function Bed() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  if (!R.rented(state)) return <Line>{t('bab1.say.katil.notRented', { price: R.PRICE.sewa })}</Line>
  return (
    <>
      <Line>{t('bab1.say.katil.ask')}</Line>
      <div className="b1row">
        <Action
          onClick={() => {
            if (act(R.sleep, 'slept', { n: state.day + 1 })) {
              useBab1.setState({ sleptAt: performance.now() })
              useBab1.getState().close()
            }
          }}
        >
          {t('bab1.say.katil.yes')}
        </Action>
        <Action onClick={() => useBab1.getState().close()}>{t('bab1.cancel')}</Action>
      </div>
    </>
  )
}

function DateSeller() {
  const { t } = useTranslation()
  const sack = useBab1((s) => s.state.sack)
  const act = useBab1((s) => s.act)
  return (
    <>
      <Line>{t('bab1.say.kurma.hello')}</Line>
      <ClueBox from="kurma" />
      {sack ? (
        <Action onClick={() => act(R.deliverSack, 'sackDelivered', { n: R.WAGE.karung })}>{t('bab1.say.kurma.deliver', { n: R.WAGE.karung })}</Action>
      ) : (
        <Line>{t('bab1.say.kurma.noSack', { n: R.WAGE.karung })}</Line>
      )}
    </>
  )
}

/** Shuffled once per visit, so the right answer is not always first. */
function useShuffled<T>(list: T[]) {
  const [order] = useState(() => [...list].sort(() => Math.random() - 0.5))
  return order
}

function Teacher() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  const q = FIRST_QUESTION
  const choices = useShuffled(q.choices)
  const [wrong, setWrong] = useState<string | null>(null)
  const ready = q.needs.every((c) => state.heard.includes(c))
  const done = state.answered.includes(q.id)
  const base = `bab1.content.${q.id}`
  return (
    <>
      <Line>{t('bab1.say.guru.hello')}</Line>
      {done ? (
        <Line>{t('bab1.say.guru.done')}</Line>
      ) : !ready ? (
        <Line>{t('bab1.say.guru.needClues')}</Line>
      ) : (
        <div className="b1quiz">
          <p className="b1quiz__q">{t(`${base}.question`)}</p>
          <div className="b1quiz__choices">
            {choices.map((c) => (
              <button
                key={c}
                className="b1action"
                data-wrong={wrong === c}
                onClick={() => {
                  if (c === q.choices[0]) act((s) => R.confirmAnswer(s, q.id), 'correct')
                  else setWrong(c)
                }}
              >
                {t(`${base}.choices.${c}`)}
              </button>
            ))}
          </div>
          {wrong && (
            <div className="b1quiz__why" role="status">
              <p>{t('bab1.say.guru.wrong', { answer: t(`${base}.choices.${q.choices[0]}`) })}</p>
              <p>{t(`${base}.reason`)}</p>
            </div>
          )}
        </div>
      )}
    </>
  )
}

function WritingDesk() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  const note = FIRST_NOTE
  const written = state.notes.includes(note.id)
  const ready = state.answered.includes(note.after)
  let blocker: string | null = null
  if (!written && ready) {
    if (!R.has(state, 'kitab')) blocker = t('bab1.say.meja.noBook', { n: R.PRICE.kitab })
    else if (!R.has(state, 'pena')) blocker = t('bab1.say.meja.noPen', { n: R.PRICE.pena })
    else if (state.ink < 1) blocker = t('bab1.say.meja.noInk', { n: R.PRICE.dakwat })
  }
  return (
    <>
      {written ? (
        <Line>{t('bab1.say.meja.written')}</Line>
      ) : !ready ? (
        <Line>{t('bab1.say.meja.notYet')}</Line>
      ) : (
        <>
          <Line>{t('bab1.say.meja.ready')}</Line>
          <blockquote className="b1note">
            <b>{t(`bab1.content.${note.id}.title`)}</b>
            <span>{t(`bab1.content.${note.id}.text`)}</span>
          </blockquote>
          {blocker ? <Line>{blocker}</Line> : <Action onClick={() => act((s) => R.record(s, note.id), 'recorded')}>{t('bab1.say.meja.write')}</Action>}
        </>
      )}
      {R.has(state, 'pena') && <p className="b1small">{t('bab1.shop.ink', { n: state.ink, max: R.INK_MAX })}</p>}
    </>
  )
}

function Talk({ target }: { target: TargetId }) {
  const { t } = useTranslation()
  const person = PEOPLE.includes(target)
  // Their models could not be fetched: plain figures stand in for them.
  const plain = useWorldReady((w) => w.people === 'failed')
  const who = personTitle(t, target)
  let body: ReactNode = null
  switch (target) {
    case 'penjaga':
      body = <Keeper />
      break
    case 'tuan':
      body = <Host />
      break
    case 'katil':
      body = <Bed />
      break
    case 'kain':
      body = (
        <>
          <Line>{t('bab1.say.kain.hello')}</Line>
          <Goods items={['beg']} />
          <Money />
        </>
      )
      break
    case 'manuskrip':
      body = (
        <>
          <Line>{t('bab1.say.manuskrip.hello')}</Line>
          <ClueBox from="manuskrip" />
          <Goods items={['kitab', 'pena', 'dakwat']} />
          <Money />
        </>
      )
      break
    case 'kurma':
      body = <DateSeller />
      break
    case 'guru':
      body = <Teacher />
      break
    case 'meja':
      body = <WritingDesk />
      break
  }
  return (
    <Sheet title={who.name} subtitle={who.role ?? (person && plain ? t('bab1.placeholderNpc') : undefined)}>
      {body}
    </Sheet>
  )
}

function TimelinePanel() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const steps = timeline(state)
  const sideState = state.sack ? 'carrying' : state.sackDay === state.day ? 'doneToday' : 'ready'
  return (
    <Sheet title={t('bab1.timeline')} subtitle={`${t('bab1.day', { n: state.day })} · ${R.rented(state) ? t('bab1.room.rented') : t('bab1.room.none')}`}>
      <ol className="b1steps">
        {steps.map((s, i) => (
          <li key={s.id} data-state={s.state}>
            <span className="b1steps__dot" aria-hidden="true">
              {s.state === 'done' ? '✓' : i + 1}
            </span>
            <span className="b1steps__name">{t(`bab1.step.${s.id}`)}</span>
            <span className="b1steps__state">{t(`bab1.stepState.${s.state}`)}</span>
          </li>
        ))}
      </ol>
      <h3 className="b1sub">{t('bab1.side.title')}</h3>
      <ul className="b1steps b1steps--side">
        <li data-state={sideState === 'doneToday' ? 'done' : 'active'}>
          <span className="b1steps__dot" aria-hidden="true">
            {sideState === 'doneToday' ? '✓' : '·'}
          </span>
          <span className="b1steps__name">{t('bab1.side.karung', { n: R.WAGE.karung })}</span>
          <span className="b1steps__state">{t(`bab1.side.${sideState}`)}</span>
        </li>
      </ul>
    </Sheet>
  )
}

function BookPanel() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const heard = CLUES.filter((c) => state.heard.includes(c.id))
  const notes = NOTES.filter((n) => state.notes.includes(n.id))
  return (
    <Sheet title={t('bab1.kitab')} subtitle={R.has(state, 'pena') ? t('bab1.book.ink', { n: state.ink, max: R.INK_MAX }) : undefined}>
      {!R.has(state, 'kitab') ? (
        <Line>{t('bab1.book.none', { n: R.PRICE.kitab })}</Line>
      ) : (
        <>
          <h3 className="b1sub">{t('bab1.book.notes')}</h3>
          {notes.length === 0 ? (
            <Line>{t('bab1.book.noNotes')}</Line>
          ) : (
            notes.map((n) => (
              <blockquote key={n.id} className="b1note">
                <b>{t(`bab1.content.${n.id}.title`)}</b>
                <span>{t(`bab1.content.${n.id}.text`)}</span>
              </blockquote>
            ))
          )}
        </>
      )}
      <h3 className="b1sub">{t('bab1.book.clues')}</h3>
      {heard.length === 0 ? (
        <Line>{t('bab1.book.noClues')}</Line>
      ) : (
        <ul className="b1list">
          {heard.map((c) => (
            <li key={c.id}>{t(`bab1.content.${c.id}.text`)}</li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}

export function Bab1Panels() {
  const panel = useBab1((s) => s.panel)
  const target = useBab1((s) => s.target)
  if (panel === 'timeline') return <TimelinePanel />
  if (panel === 'kitab') return <BookPanel />
  if (panel === 'talk' && target) return <Talk key={target} target={target} />
  return null
}
