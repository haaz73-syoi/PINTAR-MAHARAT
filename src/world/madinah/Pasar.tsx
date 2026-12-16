import { useEffect, useMemo, useState } from 'react'
import { useGLTF } from '@react-three/drei'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'
import { PASAR, PASAR_MODEL, SHOP_SIGNS } from './pasar'

/*
 * The market lane, as the owner built it in Blender. The shop names on the boards follow
 * the player's language (the model's own lettering was in Malay only).
 */

function drawSign(text: string, arabic: boolean, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * h) / w)
  const g = c.getContext('2d')!
  g.clearRect(0, 0, c.width, c.height)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.direction = arabic ? 'rtl' : 'ltr'
  const family = arabic ? 'Amiri, serif' : 'Alegreya, Georgia, serif'
  let size = Math.round(c.height * (arabic ? 0.78 : 0.68))
  g.font = `700 ${size}px ${family}`
  const room = c.width * 0.86
  const width = g.measureText(text).width
  if (width > room) {
    size = Math.floor((size * room) / width)
    g.font = `700 ${size}px ${family}`
  }
  g.fillStyle = '#f3e2bd'
  g.shadowColor = 'rgb(30 16 6 / 0.6)'
  g.shadowBlur = 3
  g.fillText(text, c.width / 2, c.height * (arabic ? 0.5 : 0.54))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** The valance of the shop canopy hangs over the top of each board: write in the visible lower band. */
const BAND = 0.56

function Signs() {
  const { t, i18n } = useTranslation()
  const arabic = i18n.language === 'ar'
  // Redraw once the fonts are in, so the first boards are not in a fallback face.
  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => {
    let live = true
    Promise.all([document.fonts.load('700 40px Amiri', 'سوق'), document.fonts.load('700 40px Alegreya', 'Pasar')]).finally(() => {
      if (live) setFontsReady(true)
    })
    return () => {
      live = false
    }
  }, [])
  const signs = useMemo(
    () =>
      SHOP_SIGNS.map((s) => {
        const map = drawSign(t(`world.shop.${s.id}`), arabic, s.w, s.h * BAND)
        return { ...s, material: new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, depthWrite: false }) }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, arabic, fontsReady],
  )
  useEffect(
    () => () =>
      signs.forEach((s) => {
        s.material.map?.dispose()
        s.material.dispose()
      }),
    [signs],
  )
  return (
    <>
      {signs.map((s) => (
        <mesh key={s.id} position={[s.x, s.y - (s.h * (1 - BAND)) / 2 + 0.01, s.z]} rotation-y={s.rotY} material={s.material}>
          <planeGeometry args={[s.w * 0.96, s.h * BAND]} />
        </mesh>
      ))}
    </>
  )
}

export function Pasar() {
  const gltf = useGLTF(PASAR_MODEL)
  const scene = useMemo(() => {
    const scene = gltf.scene.clone(true)
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
    })
    return scene
  }, [gltf])
  return (
    <group position={[PASAR.x, 0, PASAR.z]} rotation-y={PASAR.rotY}>
      <primitive object={scene} dispose={null} />
      <Signs />
    </group>
  )
}

useGLTF.preload(PASAR_MODEL)
