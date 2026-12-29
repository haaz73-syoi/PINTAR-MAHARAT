/*
 * The nine pages of Tetapan. A page shows only what truly changes something in the game; what is
 * still to be built is named as such (docs/TETAPAN-spesifikasi.md).
 */
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { setUpAccount } from '../../app/journey'
import { useSession } from '../../app/session'
import { RANGE, VOLUMES, useSettings, type Category } from '../../app/settings'
import { useAppStore } from '../../app/store'
import i18n, { LANGUAGES, directionOf } from '../../i18n'
import { useBab1 } from '../../world/madinah/bab1/store'
import { Piece } from '../kit/Piece'
import { useAbout } from './about'
import { Choice, Measure, Section, Toggle, Volume } from './controls'
import { MusicPlayer } from './MusicPlayer'
import { PrayerTimes } from './PrayerTimes'

function Audio() {
  const { t } = useTranslation()
  return (
    <>
      <Section title={t('settings.section.player')}>
        <MusicPlayer />
      </Section>
      <Section title={t('settings.section.volumes')}>
        {VOLUMES.map((v) => (
          <Volume key={v} of={v} />
        ))}
      </Section>
      <Section title={t('settings.section.more')}>
        {(['music', 'natureSound', 'steps', 'animals', 'silent'] as const).map((k) => (
          <Toggle key={k} of={k} />
        ))}
      </Section>
    </>
  )
}

function Graphics() {
  const { t } = useTranslation()
  return (
    <>
      <Section title={t('settings.section.picture')}>
        <Choice of="quality" />
        <Choice of="sharp" />
        <Toggle of="glow" />
      </Section>
      <Section title={t('settings.section.sky')}>
        <Choice of="time" />
      </Section>
    </>
  )
}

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

function Controls() {
  const { t } = useTranslation()
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  return (
    <>
      <Section title={t('settings.section.camera')}>
        <Measure of="look" min={RANGE.look[0]} max={RANGE.look[1]} step={10} />
        <Toggle of="invertY" />
      </Section>
      <Section title={t(touch ? 'settings.section.touch' : 'settings.section.keys')} plain>
        <dl className="keys">
          {(touch ? TOUCHES : KEYS).map(([how, what]) => (
            <div key={what}>
              <dt>{t(`settings.key.${what}`)}</dt>
              <dd>{typeof how === 'string' ? t(`settings.key.${how}`) : how.map((k) => <kbd key={k} className="badge">{k}</kbd>)}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </>
  )
}

function Hud() {
  const { t } = useTranslation()
  return (
    <>
      <Section title={t('settings.section.shown')}>
        <Toggle of="compass" />
        <Toggle of="map" />
        <Toggle of="quest" />
        <Toggle of="quick" />
      </Section>
      <Section title={t('settings.section.look')}>
        <Measure of="hudSize" min={RANGE.hudSize[0]} max={RANGE.hudSize[1]} />
        <Measure of="hudAlpha" min={RANGE.hudAlpha[0]} max={RANGE.hudAlpha[1]} />
        <Toggle of="northUp" />
      </Section>
    </>
  )
}

/** A row with a button at its end. */
function Act({ name, label, word, onClick }: { name: string; label: string; word: ReactNode; onClick: () => void }) {
  return (
    <div className="row" {...useAbout(name)}>
      <span className="row__label">{label}</span>
      <button type="button" className="plate-button" onClick={onClick}>
        {word}
      </button>
    </div>
  )
}

function Game({ leave }: { leave: (then: () => void) => void }) {
  const { t } = useTranslation()
  const inWorld = useAppStore((s) => s.screen === 'world')
  // The journey played last comes first in the list.
  const hero = useSession((s) => (s.status === 'guest' || s.status === 'ready' ? s.heroes?.[0]?.id : undefined))
  return (
    <>
      <Section title={t('settings.section.words')}>
        <Toggle of="areaNames" />
        <Toggle of="controlHint" />
      </Section>
      <Section title={t('settings.section.prayer')}>
        <PrayerTimes />
      </Section>
      {(inWorld || hero) && (
        <Section title={t('settings.section.leave')} plain>
          <div className="ways">
            {inWorld && (
              <Way name="leave.peta" about="petaInfo" icon={<Piece name="ikon-peta" />} onClick={() => leave(useAppStore.getState().showPeta)}>
                {t('settings.leave.peta')}
              </Way>
            )}
            {inWorld && (
              <Way name="leave.menu" about="menuInfo" icon={<Piece name="i-permainan" />} onClick={() => leave(useAppStore.getState().showMenu)}>
                {t('settings.leave.menu')}
              </Way>
            )}
            {hero && (
              <Way
                name="leave.heroes"
                about="heroesInfo"
                icon={
                  <span className="way__face">
                    <Piece name={`potret-${hero}`} />
                    <Piece name="cincin-potret" />
                  </span>
                }
                onClick={() => leave(useAppStore.getState().showHeroes)}
              >
                {t('settings.leave.heroes')}
              </Way>
            )}
          </div>
        </Section>
      )}
      {/* Tanzil gives its text away on two conditions: name the source, and link to it. */}
      <Section title={t('settings.section.sources')} plain>
        <p className="settings__note">
          {t('settings.tanzil')}{' '}
          {__TWILAX__ ? (
            <bdi>tanzil.net</bdi>
          ) : (
            <a href="https://tanzil.net" target="_blank" rel="noopener noreferrer" dir="ltr">
              tanzil.net
            </a>
          )}
        </p>
      </Section>
    </>
  )
}

/** A way out of the page: a wide leather plate with its own words under the name. */
function Way({ name, about, icon, onClick, children }: { name: string; about: string; icon: ReactNode; onClick: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  const [group] = name.split('.')
  return (
    <button type="button" className="way" onClick={onClick}>
      {icon}
      <span>
        <b>{children}</b>
        <small>{t(`settings.${group}.${about}`)}</small>
      </span>
    </button>
  )
}

function Learning() {
  const { t } = useTranslation()
  return (
    <>
      <Section title={t('settings.section.help')}>
        <Toggle of="hints" />
        <Toggle of="pointer" />
      </Section>
      <Section title={t('settings.section.soon')} plain>
        <p className="settings__note">{t('settings.soon')}</p>
      </Section>
    </>
  )
}

function Language() {
  const { t } = useTranslation()
  const value = useSettings((s) => s.now.language)
  return (
    <Section title={t('settings.section.language')} plain>
      <div className="tongues" role="radiogroup" aria-label={t('settings.section.language')}>
        {LANGUAGES.map((l) => (
          <label key={l} data-on={l === value} lang={l} dir={directionOf(l)}>
            <input type="radio" name="language" checked={l === value} onChange={() => useSettings.getState().change({ language: l })} />
            <b>{i18n.getFixedT(l)('meta.languageName')}</b>
            <small>{i18n.getFixedT(l)('menu.tagline')}</small>
          </label>
        ))}
      </div>
    </Section>
  )
}

function Access() {
  const { t } = useTranslation()
  return (
    <Section title={t('settings.section.access')}>
      <Toggle of="calm" />
      <Toggle of="bigText" />
      <Toggle of="contrast" />
    </Section>
  )
}

function Data() {
  const { t } = useTranslation()
  const status = useSession((s) => s.status)
  const profile = useSession((s) => s.profile)
  const inWorld = useAppStore((s) => s.screen === 'world')
  const saving = useBab1((s) => s.status)
  const who = status === 'guest' ? t('settings.account.guest') : (profile?.name ?? t('settings.account.none'))
  const progress = !inWorld || saving === 'off' || saving === 'loading' ? 'later' : saving === 'ready' ? 'saved' : 'local'
  return (
    <>
      <Section title={t('settings.section.account')} plain>
        <dl className="facts">
          {!__TWILAX__ && (
            <div>
              <dt>{t('settings.account.who')}</dt>
              <dd>
                <bdi>{who}</bdi>
                {profile && (
                  <small>
                    {t('chip.formShort', { form: profile.form })} <bdi>{profile.className}</bdi>
                  </small>
                )}
              </dd>
            </div>
          )}
          <div>
            <dt>{t('settings.account.progress')}</dt>
            <dd>{t(`settings.account.${progress}`)}</dd>
          </div>
        </dl>
        {status !== 'ready' && status !== 'loading' && (
          <div className="settings__offer">
            {status === 'guest' && <p>{t('settings.account.guestNote')}</p>}
            <button type="button" className="plate-button" onClick={() => setUpAccount(status === 'guest' ? 'auth' : undefined)}>
              {status === 'guest' ? t('settings.account.register') : status === 'signedOut' ? t('chip.signIn') : t(status === 'needsVerify' ? 'chip.verifyAction' : 'chip.profileAction')}
            </button>
          </div>
        )}
      </Section>
      <Section title={t('settings.section.kept')} plain>
        <dl className="facts">
          <div>
            <dt>{t('settings.kept.device')}</dt>
            <dd>{t('settings.kept.deviceList')}</dd>
          </div>
          <div>
            <dt>{t('settings.kept.cloud')}</dt>
            <dd>{t('settings.kept.cloudList')}</dd>
          </div>
        </dl>
      </Section>
      <Section title={t('settings.section.reset')}>
        <Act name="resetAll" label={t('settings.resetAll.label')} word={t('settings.foot.reset')} onClick={() => useSettings.getState().reset()} />
      </Section>
    </>
  )
}

export function Page({ page, leave }: { page: Category; leave: (then: () => void) => void }) {
  switch (page) {
    case 'audio':
      return <Audio />
    case 'graphics':
      return <Graphics />
    case 'controls':
      return <Controls />
    case 'hud':
      return <Hud />
    case 'game':
      return <Game leave={leave} />
    case 'learning':
      return <Learning />
    case 'language':
      return <Language />
    case 'access':
      return <Access />
    case 'data':
      return <Data />
  }
}
