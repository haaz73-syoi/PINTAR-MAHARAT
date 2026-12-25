import { useTranslation } from 'react-i18next'
import { TRACKS, useMusic } from '../../audio/music'
import { Piece } from '../kit/Piece'
import { Picker, Slider } from './controls'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** With one piece there is nothing to choose, to shuffle or to skip to. */
const MANY = TRACKS.length > 1

/** The music before the journey: its picture, its title, and the keys to play it with. */
export function MusicPlayer() {
  const { t } = useTranslation()
  const m = useMusic()
  const title = t(`settings.track.${m.id}`)
  return (
    <div className="player">
      <span className="player__art">
        <img src="/hud/album-senja.webp" alt="" draggable={false} />
      </span>
      <div className="player__top">
        <div className="player__words">
          <h4>{title}</h4>
          <p>
            <bdi>{t('settings.player.by')}</bdi>
          </p>
        </div>
        {MANY && <Picker label={t('settings.player.pick')} value={m.id} answers={TRACKS.map((x) => ({ id: x.id, word: t(`settings.track.${x.id}`), side: clock(x.length) }))} onChange={m.choose} />}
      </div>
      {/* A player runs left to right in every language. */}
      <div className="player__line" dir="ltr">
        <span>{clock(m.at)}</span>
        <Slider value={Math.round(m.at)} max={Math.round(m.length)} label={t('settings.player.seek')} text={`${clock(m.at)} / ${clock(m.length)}`} onChange={m.seek} />
        <span>{clock(m.length)}</span>
      </div>
      <div className="player__bottom">
        <div className="player__keys" dir="ltr">
          {MANY && (
            <>
              <button type="button" className="key" aria-pressed={m.shuffle} aria-label={t('settings.player.shuffle')} title={t('settings.player.shuffle')} onClick={() => m.setShuffle(!m.shuffle)}>
                <Piece name="k-rawak" />
              </button>
              <button type="button" className="key" aria-label={t('settings.player.prev')} title={t('settings.player.prev')} onClick={() => m.step(-1)}>
                <Piece name="k-sebelum" />
              </button>
            </>
          )}
          <button type="button" className="key key--play" aria-label={t(m.playing ? 'settings.player.pause' : 'settings.player.play')} title={t(m.playing ? 'settings.player.pause' : 'settings.player.play')} onClick={m.toggle}>
            <Piece name="butang-main" />
            <Piece name={m.playing ? 'k-jeda' : 'k-main'} />
          </button>
          {MANY && (
            <button type="button" className="key" aria-label={t('settings.player.next')} title={t('settings.player.next')} onClick={() => m.step(1)}>
              <Piece name="k-seterusnya" />
            </button>
          )}
          <button type="button" className="key" aria-pressed={m.repeat} aria-label={t('settings.player.repeat')} title={t('settings.player.repeat')} onClick={() => m.setRepeat(!m.repeat)}>
            <Piece name="k-ulang" />
          </button>
        </div>
      </div>
    </div>
  )
}
