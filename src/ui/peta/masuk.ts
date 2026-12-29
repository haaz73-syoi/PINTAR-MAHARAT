import { useCallback, useEffect, useRef, useState } from 'react'
import { lessMotion } from '../../app/settings'
import { usePlace } from '../../app/place'
import { useSession } from '../../app/session'
import { useAppStore } from '../../app/store'
import type { PlaceId } from '../../world/kota/kota'
import { useWorld } from '../../world/madinah/worldStore'
import { mayGo, useMisi } from '../../world/misi/store'

/** The world's own screen: fetched while the map is looked at, so that one press is enough. */
export const muatDunia = () => import('../world/WorldScreen')

/** How long the map leans in towards the city before its world takes over (and as long when things keep still). */
export const ZUM_MS = 700
/** A slow line is waited for here no longer than this; after it the loading screen, with its bar, takes over. */
const TUNGGU_MS = 1600
const tunggu = (ms: number) => new Promise<void>((siap) => window.setTimeout(siap, ms))

/** idle; the city being travelled to; or the city that could not be fetched. */
export type Tolak = { id: PlaceId; sebab: 'kunci' | 'gagal'; n: number } | null

/**
 * The one way into a city from the map: mosque, name, diamond, button and keys all come through here.
 * One press sets out at once; more presses while on the way do nothing. A locked city says why, a city
 * that cannot be fetched leaves the map (and the save) as it was.
 */
export function useMasuk(papan: boolean) {
  const [pilih, setPilih] = useState<PlaceId | null>(null)
  const [pergi, setPergi] = useState<PlaceId | null>(null)
  const [tolak, setTolak] = useState<Tolak>(null)
  /** Pressed before the save was read: set out as soon as it is. */
  const [nanti, setNanti] = useState(false)
  const ditunggu = useRef<PlaceId | null>(null)
  const sibuk = useRef(false)
  const hidup = useRef(true)
  const tahu = useMisi((s) => s.status === 'ready' || s.status === 'local')

  useEffect(() => {
    hidup.current = true
    void muatDunia().catch(() => {})
    return () => {
      hidup.current = false
    }
  }, [])

  const sorot = useCallback((id: PlaceId) => {
    if (sibuk.current) return
    setPilih(id)
    setTolak((lama) => (lama?.id === id ? lama : null))
  }, [])

  const masuk = useCallback(
    async (id: PlaceId) => {
      if (sibuk.current) return
      setPilih(id)
      const misi = useMisi.getState()
      ditunggu.current = null
      if (misi.status !== 'ready' && misi.status !== 'local') {
        ditunggu.current = id
        return setNanti(true)
      }
      setNanti(false)
      if (!mayGo(misi.state, id, useSession.getState().status !== 'ready')) return setTolak((lama) => ({ id, sebab: 'kunci', n: (lama?.n ?? 0) + 1 }))
      const { place, open, failed, travel } = usePlace.getState()
      if (papan && id === place) return misi.close()

      sibuk.current = true
      setTolak(null)
      setPergi(id)
      const jejak = () => misi.act((s) => (s.city === id ? s : { ...s, city: id }))
      if (papan) {
        // The world left behind is still under the board: it goes once the map covers it.
        await tunggu(lessMotion() ? 250 : ZUM_MS)
        jejak()
        misi.close()
        void travel(id)
        return
      }
      // The way there is made while the map leans in; the place one is already in needs no making.
      const jalan = place !== id || !open || failed ? travel(id) : Promise.resolve()
      try {
        if (useWorld.getState().assetError) (await import('../../world/pulih')).pulihAset()
        await Promise.all([tunggu(lessMotion() ? 250 : ZUM_MS), muatDunia(), Promise.race([jalan, tunggu(TUNGGU_MS)])])
        if (usePlace.getState().failed) throw new Error('kota')
      } catch {
        sibuk.current = false
        if (!hidup.current) return
        setPergi(null)
        setTolak((lama) => ({ id, sebab: 'gagal', n: (lama?.n ?? 0) + 1 }))
        return
      }
      if (!hidup.current) return
      jejak()
      useAppStore.getState().showWorld()
    },
    [papan],
  )

  useEffect(
    () =>
      useMisi.subscribe((s) => {
        if (ditunggu.current && (s.status === 'ready' || s.status === 'local')) void masuk(ditunggu.current)
      }),
    [masuk],
  )

  return { pilih, pergi, tolak, nanti, tahu, sorot, masuk }
}
