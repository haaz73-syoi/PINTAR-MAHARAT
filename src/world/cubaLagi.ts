import * as THREE from 'three'

/*
 * On a weak line a file of the world is asked for again before anything is given up: twice more, a little
 * later each time. Only for a line that broke or a server that was busy; a file that does not exist
 * (404) fails at once. Works for every model, since the loaders all fetch through THREE.FileLoader.
 */
export const JEDA = [800, 2500]

export const bolehCubaLagi = (ralat: unknown) => {
  const status = (ralat as { response?: { status?: number } } | undefined)?.response?.status
  if ((ralat as Error | undefined)?.name === 'AbortError') return false
  return status === undefined || status === 408 || status === 429 || status >= 500
}

const PASANG = Symbol.for('rawi.cubaLagi')
const proto = THREE.FileLoader.prototype as THREE.FileLoader & { [PASANG]?: true }
if (!proto[PASANG]) {
  proto[PASANG] = true
  const asal = proto.load
  proto.load = function (this: THREE.FileLoader, url, onLoad, onProgress, onError) {
    const cuba = (kali: number) =>
      asal.call(this, url, onLoad, onProgress, (ralat: unknown) => {
        if (kali < JEDA.length && bolehCubaLagi(ralat)) setTimeout(() => cuba(kali + 1), JEDA[kali])
        else onError?.(ralat)
      })
    return cuba(0)
  }
}
