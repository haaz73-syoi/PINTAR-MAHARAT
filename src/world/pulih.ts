import { useLoader } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useWorld } from './madinah/worldStore'
import { lupaGagal } from './gambar'

/*
 * After a file of the world could not be fetched: the loaders remember the failure for good, so the next
 * visit would fail at once even with the line back. Forgetting that one file lets it be asked for again.
 */
export const failGagal = (pesan: string) => /Could not load (\S+?):/.exec(pesan)?.[1] ?? null

export function pulihAset() {
  const { assetError, setAssetError } = useWorld.getState()
  if (!assetError) return
  const fail = failGagal(assetError)
  if (fail) {
    useGLTF.clear(fail)
    useLoader.clear(THREE.TextureLoader, fail)
  }
  lupaGagal()
  setAssetError(null)
}
