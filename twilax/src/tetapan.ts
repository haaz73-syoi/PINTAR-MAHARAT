/*
 * The game keeps its settings in localStorage, which Twilax empties with every new version. So they are
 * kept by Twilax as well: put back before the game opens, and sent along whenever the game keeps them.
 *
 * Twilax takes them to the player's other devices, therefore two things are not among them: what suits
 * only one device (the picture quality), and the area chosen for the prayer times ('rawi-solat'), which
 * by the owner's rule never leaves the device.
 */
import { twilax } from '@twilax/sdk'

const KEYS = ['rawi.language', 'rawi-settings', 'rawi-world-settings', 'rawi-music']
const OF_ONE_DEVICE = ['quality', 'sharp']

function parts(text: string | null): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(text ?? '')
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const own = (o: Record<string, unknown> | null) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => OF_ONE_DEVICE.includes(k)))
const shared = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => !OF_ONE_DEVICE.includes(k)))

export async function bacaTetapan() {
  await Promise.all(
    KEYS.map(async (key) => {
      try {
        const kept = await twilax.storage.get(key)
        if (kept === null) return
        const o = parts(kept)
        localStorage.setItem(key, o ? JSON.stringify({ ...o, ...own(parts(localStorage.getItem(key))) }) : kept)
      } catch {
        // No store here: what this browser remembers has to do.
      }
    }),
  )

  const keep = Storage.prototype.setItem
  Storage.prototype.setItem = function (key: string, value: string) {
    keep.call(this, key, value)
    if (this !== localStorage || !KEYS.includes(key)) return
    const o = parts(value)
    void twilax.storage.set(key, o ? JSON.stringify(shared(o)) : value).catch(() => undefined)
  }
}
