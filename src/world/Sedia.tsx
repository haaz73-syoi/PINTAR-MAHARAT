import { useEffect, useRef, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import type * as THREE from 'three'
import { useLowQuality } from './madinah/worldStore'
import { siapkan } from './siap'

/**
 * For what joins the world after it has opened: hidden until the graphics card has its pictures and
 * shaders, so that the walk does not stop when it appears. Goes inside the Suspense it is waited for by.
 */
export function Sedia({ children, onReady, name }: { children: ReactNode; onReady?: () => void; name?: string }) {
  const group = useRef<THREE.Group>(null)
  const get = useThree((s) => s.get)
  const low = useLowQuality()
  const first = useRef({ low, onReady })
  useEffect(() => {
    let live = true
    const root = group.current!
    const { gl, camera, scene } = get()
    siapkan(gl, root, camera, scene, first.current.low, () => live).then(() => {
      if (!live) return
      root.visible = true
      first.current.onReady?.()
    })
    return () => {
      live = false
    }
  }, [get])
  return (
    <group ref={group} name={name} visible={false}>
      {children}
    </group>
  )
}
