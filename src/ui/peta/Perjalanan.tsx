import { Suspense, lazy } from 'react'
import { useAppStore } from '../../app/store'
import { useMisiSession } from '../world/misiHooks'
import { PetaKota } from './PetaKota'
import { muatDunia } from './masuk'

const WorldScreen = lazy(() => muatDunia().then((m) => ({ default: m.WorldScreen })))

/** The map and the world share one reading of the save: what is unlocked on the map is what the world opens. */
export function Perjalanan() {
  const screen = useAppStore((s) => s.screen)
  useMisiSession()
  if (screen !== 'world') return <PetaKota />
  return (
    <Suspense fallback={<div className="peta__sambung" />}>
      <WorldScreen />
    </Suspense>
  )
}
