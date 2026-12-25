/*
 * The azan, heard when a prayer comes in where the player is (src/solat/solat.ts says when). Only the
 * recording of a real voice, used with leave, may ever be heard here: nothing made by computer (the
 * owner's rule). The recording is public/audio/azan.mp3, and public/audio/SUMBER.md says whose it is;
 * a game built without that file is silent and asks for nothing.
 */
import { create } from 'zustand'
import { atNextTouch, into, whenAllowed } from './mixer'
import { useMusic } from './music'

const RECORDING = __AZAN__ ? '/audio/azan.mp3' : null

/** A thousandth of a second of nothing. */
const HUSH = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA=='

/** Whether it is being heard at this moment. */
export const useAzan = create<{ heard: boolean }>(() => ({ heard: false }))
/** While it is heard there is no music, and the market lowers its voice. */
export const calling = () => useAzan.getState().heard

let player: HTMLAudioElement | null = null
/** It has begun and not yet come to its end. */
let under = false

function deck() {
  if (player) return player
  const el = new Audio()
  el.preload = 'auto'
  const { ctx, out } = into('quran')
  ctx.createMediaElementSource(el).connect(out)
  const tell = () => {
    const heard = under && !el.paused && !el.ended
    if (heard === calling()) return
    useAzan.setState({ heard })
    useMusic.getState().hold(heard)
  }
  el.addEventListener('playing', tell)
  el.addEventListener('pause', tell)
  el.addEventListener('ended', () => {
    under = false
    tell()
  })
  player = el
  return el
}

/** Loads the recording, so that the azan begins the moment the time comes in. */
export function prepareCall() {
  if (RECORDING && whenAllowed() && !deck().src.endsWith(RECORDING)) deck().src = RECORDING
}

/** On some phones a sound may start by itself only if its player was once started by a touch: call this from one. */
export function unlockCall() {
  if (!RECORDING || player) return
  deck().src = HUSH
  void deck().play().catch(() => {})
}

/** Before the first touch no page may make a sound; the azan then waits for it. */
function start() {
  if (!under) return
  if (!whenAllowed()) return atNextTouch(start)
  prepareCall()
  void deck()
    .play()
    .catch((e: unknown) => e instanceof DOMException && e.name === 'NotAllowedError' && atNextTouch(start))
}

export function callToPrayer() {
  if (!RECORDING) return
  under = true
  if (player) player.currentTime = 0
  start()
}

/** Silenced by hand, or let on again from where it stopped. */
export function silenceCall(on: boolean) {
  if (on) player?.pause()
  else start()
}

/** Away for longer than this, the azan is over: nobody comes back from the prayer to the middle of its call. */
const AWAY = 60_000
/** When another app or tab came in front of it, or 0. */
let left = 0
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    left = under && player && !player.paused ? Date.now() : 0
    player?.pause()
  } else if (left) {
    if (Date.now() - left < AWAY) start()
    else under = false
  }
})
