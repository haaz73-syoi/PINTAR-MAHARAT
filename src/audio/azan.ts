/*
 * The call to prayer. Only the recording of a real voice, used with leave, may ever be heard here:
 * nothing made by computer (the owner's rule). Until there is one `src` stays empty, and nothing is
 * fetched or played. Where a recording comes from is written down in public/audio/SUMBER.md.
 */
import { into, whenAllowed } from './mixer'

export const AZAN: { src?: string } = {}

let player: HTMLAudioElement | null = null
/** Heard once in a visit, however often the traveller turns the dial of the day. */
let called = false

/** While it is heard the music stops and the market lowers its voice. */
export const calling = () => !!player && !player.paused && !player.ended

export function callToPrayer() {
  if (!AZAN.src || called || !whenAllowed()) return
  called = true
  if (!player) {
    player = new Audio(AZAN.src)
    const { ctx, out } = into('quran')
    ctx.createMediaElementSource(player).connect(out)
  }
  player.currentTime = 0
  void player.play().catch(() => {})
}

/** Tetapan stops the world: the call waits with it, and goes on from the same place. */
export function pauseCall(on: boolean) {
  if (!player || !called || player.ended) return
  if (on) player.pause()
  else if (player.currentTime > 0) void player.play().catch(() => {})
}

/** The traveller has left the world. */
export function endCall() {
  called = false
  player?.pause()
  if (player) player.currentTime = 0
}
