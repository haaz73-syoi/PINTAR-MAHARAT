/*
 * Bab 1 on screen: the E / tap prompt; short messages; talking, shops, the halaqah and the writing
 * desk (all in the dialogue box, kit/Dialog.tsx); and the panels Timeline, Book and Items. What
 * shows while walking is in Hud.tsx. Every panel works with the keyboard (Tab, Enter, Esc) and by
 * touch, and gives movement back on closing.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { CLUES, FIRST_NOTE, FIRST_QUESTION, NOTES } from '../../world/madinah/bab1/content'
import { inHand, objective, timeline, type TargetId } from '../../world/madinah/bab1/plan'
import * as R from '../../world/madinah/bab1/state'
import { useBab1 } from '../../world/madinah/bab1/store'
import { useWorldReady } from '../../world/madinah/ready'
import { CloseIcon, DoorIcon, UserIcon } from '../icons'
import { Dialog, Pilih, Soalan } from '../kit/Dialog'
import { Piece } from '../kit/Piece'
import './Bab1Hud.css'

const PEOPLE: TargetId[] = ['penjaga', 'tuan', 'kain', 'manuskrip', 'kurma', 'guru']

/* ---------------------------------------------------------------- walking */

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
      <div className="b1panel__sheet sheet" ref={ref} tabIndex={-1}>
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

/** What there is to spend. */
function Money() {
  const { t } = useTranslation()
  const dinar = useBab1((s) => s.state.dinar)
  return (
    <p className="b1money">
      <Piece name="syiling" /> {t('bab1.shop.youHave', { n: dinar })}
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

/* ---------------------------------------------------------------- talking */

/** What somebody has to say now, what lies under it, and what can be done about it. */
interface Bicara {
  ucapan: string[]
  bawah?: ReactNode
  aksi?: ReactNode
}
const tutup = () => useBab1.getState().close()

function Tutup() {
  const { t } = useTranslation()
  return <Pilih onClick={tutup}>{t('bab1.close')}</Pilih>
}

/** The dialogue box with the day's task above it, as the card shows it. */
function Bual({ target, ucapan, bawah, aksi }: { target: TargetId } & Bicara) {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  // Their models could not be fetched: plain figures stand in for them.
  const plain = useWorldReady((w) => w.people === 'failed')
  const person = PEOPLE.includes(target)
  const who = personTitle(t, target)
  const goal = objective(state)
  const arah = goal ? `${t(`bab1.goal.${goal.key}`, { price: R.PRICE.sewa })}${goal.total > 1 ? ` (${goal.done}/${goal.total})` : ''}` : t('bab1.goal.finished')
  return (
    <Dialog
      nama={who.name}
      kerja={who.role ?? (person && plain ? t('bab1.placeholderNpc') : undefined)}
      potret={person ? target : undefined}
      ucapan={ucapan.map((kata) => ({ kata }))}
      tugas={{ tajuk: t('bab1.title'), arah }}
      tutup={tutup}
      aksi={aksi}
    >
      {bawah}
    </Dialog>
  )
}

/** A clue told at a stall: anyone may listen (no book or pen needed), as often as they like. */
function useClue(from: 'manuskrip' | 'kurma') {
  const { t } = useTranslation()
  const act = useBab1((s) => s.act)
  const heard = useBab1((s) => s.state.heard)
  const [dengar, setDengar] = useState(false)
  const clue = CLUES.find((c) => c.from === from)
  if (!clue) return { kata: [] as string[], butang: null }
  return {
    kata: dengar ? [t(`bab1.content.${clue.id}.text`)] : [],
    butang: dengar ? null : (
      <Pilih
        utama={!heard.includes(clue.id)}
        onClick={() => {
          if (heard.includes(clue.id) || act((s) => R.hear(s, clue.id), 'heard')) setDengar(true)
        }}
      >
        {t('bab1.listen')}
      </Pilih>
    ),
  }
}

function Keeper() {
  const { t } = useTranslation()
  const told = useBab1((s) => s.state.flags.includes('hint'))
  const act = useBab1((s) => s.act)
  const hello = t('bab1.say.penjaga.hello')
  if (told) return <Bual target="penjaga" ucapan={[hello, t('bab1.say.penjaga.hint', { price: R.PRICE.sewa }), t('bab1.say.penjaga.sack')]} />
  return (
    <Bual
      target="penjaga"
      ucapan={[hello]}
      aksi={
        <>
          <Tutup />
          <Pilih utama onClick={() => act(R.askCaravan, 'hint')}>
            {t('bab1.say.penjaga.ask')}
          </Pilih>
        </>
      }
    />
  )
}

function Host() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  const [confirm, setConfirm] = useState(false)
  const goal = objective(state)
  const { water } = state
  const rented = R.rented(state)
  const boleh = !rented && (water === 'paid' || state.dinar >= R.PRICE.sewa)
  if (confirm && !rented)
    return (
      <Bual
        target="tuan"
        ucapan={[t('bab1.say.tuan.rentConfirm', { price: R.PRICE.sewa, have: state.dinar })]}
        aksi={
          <>
            <Pilih onClick={() => setConfirm(false)}>{t('bab1.cancel')}</Pilih>
            <Pilih
              utama
              onClick={() => {
                if (act(R.rentRoom, 'rented')) setConfirm(false)
              }}
            >
              {t('bab1.say.tuan.rentYes')}
            </Pilih>
          </>
        }
      />
    )
  const ucapan = [t('bab1.say.tuan.hello')]
  if (water === 'none') ucapan.push(t('bab1.say.tuan.offer', { n: R.WAGE.air, price: R.PRICE.sewa }))
  else if (water === 'returned') ucapan.push(t('bab1.say.tuan.claimLine'))
  else if (water === 'paid') ucapan.push(t('bab1.say.tuan.paid'))
  else if (goal) ucapan.push(t('bab1.say.tuan.working', { goal: t(`bab1.goal.${goal.key}`, { price: R.PRICE.sewa }) }))
  if (rented) ucapan.push(t('bab1.say.tuan.rented'))
  else if (boleh) ucapan.push(t('bab1.say.tuan.rentOffer', { price: R.PRICE.sewa }))
  return (
    <Bual
      target="tuan"
      ucapan={ucapan}
      bawah={<Money />}
      aksi={
        <>
          <Tutup />
          {water === 'none' && (
            <Pilih utama={!boleh} onClick={() => act(R.acceptWaterJob, 'accepted')}>
              {t('bab1.say.tuan.accept')}
            </Pilih>
          )}
          {boleh && (
            <Pilih utama={water !== 'returned'} onClick={() => setConfirm(true)}>
              {t('bab1.say.tuan.rent')} · {t('bab1.shop.price', { n: R.PRICE.sewa })}
            </Pilih>
          )}
          {water === 'returned' && (
            <Pilih utama onClick={() => act(R.claimWaterWage, 'paid', { n: R.WAGE.air })}>
              {t('bab1.say.tuan.claim', { n: R.WAGE.air })}
            </Pilih>
          )}
        </>
      }
    />
  )
}

function Bed() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  if (!R.rented(state)) return <Bual target="katil" ucapan={[t('bab1.say.katil.notRented', { price: R.PRICE.sewa })]} />
  return (
    <Bual
      target="katil"
      ucapan={[t('bab1.say.katil.ask')]}
      aksi={
        <>
          <Pilih onClick={tutup}>{t('bab1.cancel')}</Pilih>
          <Pilih
            utama
            onClick={() => {
              if (act(R.sleep, 'slept', { n: state.day + 1 })) {
                useBab1.setState({ sleptAt: performance.now() })
                tutup()
              }
            }}
          >
            {t('bab1.say.katil.yes')}
          </Pilih>
        </>
      }
    />
  )
}

function ClothSeller() {
  const { t } = useTranslation()
  return (
    <Bual
      target="kain"
      ucapan={[t('bab1.say.kain.hello')]}
      bawah={
        <>
          <Goods items={['beg']} />
          <Money />
        </>
      }
    />
  )
}

function ManuscriptSeller() {
  const { t } = useTranslation()
  const clue = useClue('manuskrip')
  return (
    <Bual
      target="manuskrip"
      ucapan={[t('bab1.say.manuskrip.hello'), ...clue.kata]}
      bawah={
        <>
          <Goods items={['kitab', 'pena', 'dakwat']} />
          <Money />
        </>
      }
      aksi={
        <>
          <Tutup />
          {clue.butang}
        </>
      }
    />
  )
}

function DateSeller() {
  const { t } = useTranslation()
  const sack = useBab1((s) => s.state.sack)
  const act = useBab1((s) => s.act)
  const clue = useClue('kurma')
  return (
    <Bual
      target="kurma"
      ucapan={[t('bab1.say.kurma.hello'), ...(sack ? [] : [t('bab1.say.kurma.noSack', { n: R.WAGE.karung })]), ...clue.kata]}
      aksi={
        <>
          <Tutup />
          {clue.butang}
          {sack && (
            <Pilih utama onClick={() => act(R.deliverSack, 'sackDelivered', { n: R.WAGE.karung })}>
              {t('bab1.say.kurma.deliver', { n: R.WAGE.karung })}
            </Pilih>
          )}
        </>
      }
    />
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
  const hello = t('bab1.say.guru.hello')
  if (done || !ready) return <Bual target="guru" ucapan={[hello, t(done ? 'bab1.say.guru.done' : 'bab1.say.guru.needClues')]} />
  return (
    <Bual
      target="guru"
      ucapan={[hello, t(`${base}.question`)]}
      bawah={
        <>
          <Soalan
            senarai={choices.map((c) => ({
              id: c,
              label: t(`${base}.choices.${c}`),
              salah: wrong === c,
              onClick: () => {
                if (c === q.choices[0]) act((s) => R.confirmAnswer(s, q.id), 'correct')
                else setWrong(c)
              },
            }))}
          />
          {wrong && (
            <div className="dlg__sebab" role="status">
              <p>{t('bab1.say.guru.wrong', { answer: t(`${base}.choices.${q.choices[0]}`) })}</p>
              <p>{t(`${base}.reason`)}</p>
            </div>
          )}
        </>
      }
    />
  )
}

function WritingDesk() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const act = useBab1((s) => s.act)
  const note = FIRST_NOTE
  const written = state.notes.includes(note.id)
  const ready = state.answered.includes(note.after)
  const ink = R.has(state, 'pena') && <p className="b1small">{t('bab1.shop.ink', { n: state.ink, max: R.INK_MAX })}</p>
  if (written || !ready) return <Bual target="meja" ucapan={[t(written ? 'bab1.say.meja.written' : 'bab1.say.meja.notYet')]} bawah={ink} />
  let blocker: string | null = null
  if (!R.has(state, 'kitab')) blocker = t('bab1.say.meja.noBook', { n: R.PRICE.kitab })
  else if (!R.has(state, 'pena')) blocker = t('bab1.say.meja.noPen', { n: R.PRICE.pena })
  else if (state.ink < 1) blocker = t('bab1.say.meja.noInk', { n: R.PRICE.dakwat })
  return (
    <Bual
      target="meja"
      ucapan={[t('bab1.say.meja.ready')]}
      bawah={
        <>
          <blockquote className="b1note">
            <b>{t(`bab1.content.${note.id}.title`)}</b>
            <span>{t(`bab1.content.${note.id}.text`)}</span>
          </blockquote>
          {blocker && <p className="dlg__sebab">{blocker}</p>}
          {ink}
        </>
      }
      aksi={
        <>
          <Tutup />
          {!blocker && (
            <Pilih utama onClick={() => act((s) => R.record(s, note.id), 'recorded')}>
              {t('bab1.say.meja.write')}
            </Pilih>
          )}
        </>
      }
    />
  )
}

const TALK: Partial<Record<TargetId, () => ReactNode>> = {
  penjaga: Keeper,
  tuan: Host,
  katil: Bed,
  kain: ClothSeller,
  manuskrip: ManuscriptSeller,
  kurma: DateSeller,
  guru: Teacher,
  meja: WritingDesk,
}

/* ---------------------------------------------------------------- the journal, the book, the bag */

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

/** What the traveller owns and carries. */
function BagPanel() {
  const { t } = useTranslation()
  const state = useBab1((s) => s.state)
  const held = inHand(state)
  return (
    <Sheet title={t('bab1.bag.title')}>
      {state.items.length === 0 && !held && <Line>{t('bab1.bag.empty')}</Line>}
      <ul className="b1goods">
        {state.items.map((id) => (
          <li key={id} data-owned="true">
            <span className="b1goods__name">
              <b>{t(`bab1.item.${id}`, { n: R.INK_MAX })}</b>
              <small>{id === 'pena' ? t('bab1.bag.ink', { n: state.ink, max: R.INK_MAX }) : t('bab1.shop.owned')}</small>
            </span>
          </li>
        ))}
      </ul>
      {held && <Line>{t(`bab1.hand.${held}`)}</Line>}
      <Money />
    </Sheet>
  )
}

export function Bab1Panels() {
  const panel = useBab1((s) => s.panel)
  const target = useBab1((s) => s.target)
  if (panel === 'timeline') return <TimelinePanel />
  if (panel === 'kitab') return <BookPanel />
  if (panel === 'barang') return <BagPanel />
  const Talk = panel === 'talk' && target ? TALK[target] : undefined
  return Talk ? <Talk key={target} /> : null
}
