import { useEffect, useMemo, useState } from 'react'
import { useGLTF } from '@react-three/drei'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'
import { useGrain } from './plaster'
import { PASAR, PASAR_MODEL, SHOP_SIGNS } from './pasar'

/*
 * The market lane, as the owner built it in Blender. The shop names on the boards follow
 * the player's language (the model's own lettering was in Malay only).
 *
 * The owner's boards sit flat on the shop fronts, so a player walking down the lane sees them
 * edge-on. Each shop also gets a hanging blade sign (three.js) that sticks out into the lane with
 * a face towards each end, in large light lettering on dark wood, readable while walking.
 * The boards carry the short name (world.shopSign); the full name (world.shop) is for menus.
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

/** Hanging blade sign, in the lane's own axes (the lane runs along x; shop fronts at z = +-4). */
const BLADE = { depth: 1.5, height: 0.56, thick: 0.07, out: 1.5, front: 4.02, armY: 2.86, top: 2.72 }

function drawBlade(text: string, arabic: boolean) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * BLADE.height) / BLADE.depth)
  const g = c.getContext('2d')!
  g.fillStyle = '#2b190d'
  g.fillRect(0, 0, c.width, c.height)
  g.strokeStyle = '#c9974d'
  g.lineWidth = 14
  g.strokeRect(16, 16, c.width - 32, c.height - 32)
  g.strokeStyle = 'rgb(201 151 77 / 0.45)'
  g.lineWidth = 4
  g.strokeRect(40, 40, c.width - 80, c.height - 80)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.direction = arabic ? 'rtl' : 'ltr'
  const family = arabic ? 'Amiri, serif' : 'Alegreya, Georgia, serif'
  let size = Math.round(c.height * (arabic ? 0.62 : 0.5))
  g.font = `700 ${size}px ${family}`
  const room = c.width - 150
  const width = g.measureText(text).width
  if (width > room) {
    size = Math.floor((size * room) / width)
    g.font = `700 ${size}px ${family}`
  }
  g.fillStyle = '#fff2d2'
  g.fillText(text, c.width / 2, c.height * (arabic ? 0.47 : 0.53))
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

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
        const label = t(`world.shopSign.${s.id}`)
        const map = drawSign(label, arabic, s.w, s.h * BAND)
        const blade = drawBlade(label, arabic)
        const face = new THREE.MeshStandardMaterial({ map: blade, emissiveMap: blade, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.85 })
        // Out from the shop front, at the end of the front away from the middle of the lane
        // (clear of the lane-shade posts).
        const side = Math.sign(s.z)
        return {
          ...s,
          material: new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.8, depthWrite: false }),
          face,
          bx: s.x + Math.sign(s.x) * 1.5,
          bz: side * (BLADE.front - BLADE.out / 2 - 0.08),
          armZ: side * (BLADE.front - BLADE.out / 2),
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, arabic, fontsReady],
  )
  useEffect(
    () => () =>
      signs.forEach((s) => {
        s.material.map?.dispose()
        s.material.dispose()
        s.face.map?.dispose()
        s.face.dispose()
      }),
    [signs],
  )
  const wood = useMemo(() => new THREE.MeshStandardMaterial({ color: '#3a2414', roughness: 0.8 }), [])
  const iron = useMemo(() => new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.5, metalness: 0.6 }), [])
  useEffect(
    () => () => {
      wood.dispose()
      iron.dispose()
    },
    [wood, iron],
  )
  return (
    <>
      {signs.map((s) => (
        <mesh key={s.id} position={[s.x, s.y - (s.h * (1 - BAND)) / 2 + 0.01, s.z]} rotation-y={s.rotY} material={s.material}>
          <planeGeometry args={[s.w * 0.96, s.h * BAND]} />
        </mesh>
      ))}
      {signs.map((s) => (
        <group key={`blade-${s.id}`}>
          {/* iron arm from the shop front, and two rods the board hangs from */}
          <mesh position={[s.bx, BLADE.armY, s.armZ]} material={iron}>
            <boxGeometry args={[0.05, 0.05, BLADE.out + 0.1]} />
          </mesh>
          {[-1, 1].map((k) => (
            <mesh key={k} position={[s.bx, (BLADE.armY + BLADE.top) / 2, s.bz + (k * BLADE.depth) / 2.6]} material={iron}>
              <boxGeometry args={[0.02, BLADE.armY - BLADE.top, 0.02]} />
            </mesh>
          ))}
          {/* the board: lettering on both faces that look along the lane (+x and -x) */}
          <mesh
            position={[s.bx, BLADE.top - BLADE.height / 2, s.bz]}
            material={[s.face, s.face, wood, wood, wood, wood]}
            castShadow
          >
            <boxGeometry args={[BLADE.thick, BLADE.height, BLADE.depth]} />
          </mesh>
        </group>
      ))}
    </>
  )
}

export function Pasar() {
  const gltf = useGLTF(PASAR_MODEL)
  useGrain(gltf.scene, undefined, 'pasar')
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
