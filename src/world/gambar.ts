import * as THREE from 'three'
import { JEDA } from './cubaLagi'

/*
 * Pictures for the surfaces of the world. Every picture is loaded and sent to the graphics card once,
 * however many parts of the world wear it, and only in the form in which it is worn. (drei's useGambar
 * loads it afresh for every list it stands in, and sends the loaded original too, which nobody sees.)
 *
 * Each list of pictures has its own textures, so one part may tile a picture differently from another;
 * parts that ask for the same tiling, colours and sharpness share it on the graphics card.
 */

type Senarai = string | readonly string[] | Readonly<Record<string, string>>
type Hasil<T> = T extends string ? THREE.Texture : T extends readonly string[] ? THREE.Texture[] : { [K in keyof T]: THREE.Texture }

const urls = (input: Senarai) => (typeof input === 'string' ? [input] : Object.values(input))
const loader = new THREE.TextureLoader()
const loaded = new Map<string, Promise<THREE.Texture>>()
/** What has come, to be worn at once: waiting even for a moment has its part of the world built twice. */
const here = new Map<string, THREE.Texture>()
const asked = new Map<string, Promise<void>>()
const failed = new Map<string, unknown>()
const sets = new Map<string, THREE.Texture[]>()

/**
 * The picture itself never changes, only how it is worn. Without this every new wearer (three marks each
 * copy as changed) would have it sent to the graphics card again.
 */
function once(t: THREE.Texture) {
  Object.defineProperty(t.source, 'needsUpdate', { set() {} })
}

function load(url: string) {
  let one = loaded.get(url)
  if (!one) {
    const cuba = (kali: number): Promise<THREE.Texture> =>
      loader.loadAsync(url).catch(async () => {
        if (kali >= JEDA.length) throw new Error(`Could not load ${url}: picture`)
        await new Promise((go) => setTimeout(go, JEDA[kali]))
        return cuba(kali + 1)
      })
    one = cuba(0).then((t) => {
      once(t)
      here.set(url, t)
      return t
    })
    loaded.set(url, one)
    // Not remembered as failed for good: a later visit may ask again.
    one.catch(() => loaded.delete(url))
  }
  return one
}

/** After a failed visit: let the pictures that would not come be asked for again. */
export const lupaGagal = () => failed.clear()

export function useGambar<T extends Senarai>(input: T): Hasil<T> {
  const list = urls(input)
  const key = list.join('\n')
  if (!sets.has(key) && list.every((url) => here.has(url))) sets.set(key, list.map((url) => here.get(url)!.clone()))
  if (failed.has(key)) throw failed.get(key)
  if (!sets.has(key)) {
    let all = asked.get(key)
    if (!all) {
      all = Promise.all(list.map(load)).then((from) => void sets.set(key, from.map((t) => t.clone())))
      asked.set(key, all)
      all
        .catch((why) => failed.set(key, why))
        .finally(() => asked.delete(key))
    }
    // Suspends. (Not with React's `use`: what comes after it in the component may then fail to be rebuilt.)
    throw all
  }
  return susun(input, sets.get(key)!) as Hasil<T>
}

const named = new WeakMap<THREE.Texture[], unknown>()
/** The set under the names of the list; the same object every time, for those who remember by it. */
function susun(input: Senarai, set: THREE.Texture[]) {
  if (typeof input === 'string') return set[0]
  if (Array.isArray(input)) return set
  const names = Object.keys(input)
  let known = named.get(set) as Record<string, THREE.Texture> | undefined
  if (!known || names.some((n) => !known![n])) {
    known = { ...known, ...Object.fromEntries(names.map((n, i) => [n, set[i]])) }
    named.set(set, known)
  }
  return known
}

useGambar.preload = (input: Senarai) => {
  // (A failure is told to whoever wears it.)
  for (const url of urls(input)) load(url).catch(() => undefined)
}

/** Lets go of pictures that only this part of the world used. */
useGambar.clear = (input: Senarai) => {
  failed.clear()
  for (const url of urls(input)) {
    for (const [key, set] of sets) {
      if (!key.split('\n').includes(url)) continue
      set.forEach((t) => t.dispose())
      sets.delete(key)
    }
    loaded.delete(url)
    here.delete(url)
  }
}
