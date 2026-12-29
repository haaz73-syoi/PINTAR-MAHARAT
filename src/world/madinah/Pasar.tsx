import { useEffect, useMemo, useState } from 'react'
import { useGLTF } from '@react-three/drei'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { shopLamps, wallsAndThings } from './bahanPasar'
import { SHOP_LAMPS, usePhase } from './cahaya'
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

/** One picture for all the boards, each on a strip of its own: one drawing for seven boards, not one each. */
interface Strip {
  w: number
  h: number
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void
}
const STRIP = 1024

function strips(list: Strip[]) {
  const tall = list.map((s) => Math.round((STRIP * s.h) / s.w))
  const c = document.createElement('canvas')
  c.width = STRIP
  // A little air between them, so that no board borrows from its neighbour when seen from far.
  c.height = tall.reduce((a, h) => a + h + 8, 0)
  const g = c.getContext('2d')!
  let y = 0
  const at = list.map((s, i) => {
    g.save()
    g.translate(0, y)
    g.beginPath()
    g.rect(0, 0, STRIP, tall[i])
    g.clip()
    s.draw(g, STRIP, tall[i])
    g.restore()
    const range: [number, number] = [1 - (y + tall[i]) / c.height, 1 - y / c.height]
    y += tall[i] + 8
    return range
  })
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return { map, at }
}

/** A piece whose picture is one strip of the whole. */
function onStrip(g: THREE.BufferGeometry, [low, high]: [number, number]) {
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setY(i, low + uv.getY(i) * (high - low))
  return g
}

function lettering(g: CanvasRenderingContext2D, text: string, arabic: boolean, w: number, size: number, room: number) {
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.direction = arabic ? 'rtl' : 'ltr'
  const family = arabic ? 'Amiri, serif' : 'Alegreya, Georgia, serif'
  g.font = `700 ${size}px ${family}`
  const width = g.measureText(text).width
  if (width > room) g.font = `700 ${Math.floor((size * room) / width)}px ${family}`
  return w / 2
}

function drawSign(g: CanvasRenderingContext2D, text: string, arabic: boolean, w: number, h: number) {
  const x = lettering(g, text, arabic, w, Math.round(h * (arabic ? 0.78 : 0.68)), w * 0.86)
  g.fillStyle = '#f3e2bd'
  g.shadowColor = 'rgb(30 16 6 / 0.6)'
  g.shadowBlur = 3
  g.fillText(text, x, h * (arabic ? 0.5 : 0.54))
}

/** The valance of the shop canopy hangs over the top of each board: write in the visible lower band. */
const BAND = 0.56

/** Hanging blade sign, in the lane's own axes (the lane runs along x; shop fronts at z = +-4). */
const BLADE = { depth: 1.5, height: 0.56, thick: 0.07, out: 1.5, front: 4.02, armY: 2.86, top: 2.72 }

function drawBlade(g: CanvasRenderingContext2D, text: string, arabic: boolean, w: number, h: number) {
  g.fillStyle = '#2b190d'
  g.fillRect(0, 0, w, h)
  g.strokeStyle = '#c9974d'
  g.lineWidth = 14
  g.strokeRect(16, 16, w - 32, h - 32)
  g.strokeStyle = 'rgb(201 151 77 / 0.45)'
  g.lineWidth = 4
  g.strokeRect(40, 40, w - 80, h - 80)
  const x = lettering(g, text, arabic, w, Math.round(h * (arabic ? 0.62 : 0.5)), w - 150)
  g.fillStyle = '#fff2d2'
  g.fillText(text, x, h * (arabic ? 0.47 : 0.53))
}

/** The two broad sides of a board (its lettered faces), or its four edges, from one box. */
function side(box: THREE.BoxGeometry, faces: boolean) {
  const g = box.clone()
  const all = [...g.index!.array]
  // Six corners to a side, in the order +x, -x, then the edges.
  g.setIndex(faces ? all.slice(0, 12) : all.slice(12))
  g.clearGroups()
  return g.toNonIndexed()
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
  const made = useMemo(
    () => {
      const label = (id: string) => t(`world.shopSign.${id}`)
      const flat = strips(SHOP_SIGNS.map((s) => ({ w: s.w, h: s.h * BAND, draw: (g, w, h) => drawSign(g, label(s.id), arabic, w, h) })))
      const hung = strips(SHOP_SIGNS.map((s) => ({ w: BLADE.depth, h: BLADE.height, draw: (g, w, h) => drawBlade(g, label(s.id), arabic, w, h) })))
      const boards: THREE.BufferGeometry[] = []
      const faces: THREE.BufferGeometry[] = []
      const edges: THREE.BufferGeometry[] = []
      const iron: THREE.BufferGeometry[] = []
      SHOP_SIGNS.forEach((s, i) => {
        boards.push(onStrip(new THREE.PlaneGeometry(s.w * 0.96, s.h * BAND), flat.at[i]).rotateY(s.rotY).translate(s.x, s.y - (s.h * (1 - BAND)) / 2 + 0.01, s.z))
        // Out from the shop front, at the end of the front away from the middle of the lane
        // (clear of the lane-shade posts).
        const out = Math.sign(s.z)
        const x = s.x + Math.sign(s.x) * 1.5
        const z = out * (BLADE.front - BLADE.out / 2 - 0.08)
        const board = new THREE.BoxGeometry(BLADE.thick, BLADE.height, BLADE.depth)
        const y = BLADE.top - BLADE.height / 2
        // The board: lettering on both faces that look along the lane (+x and -x).
        faces.push(onStrip(side(board, true), hung.at[i]).translate(x, y, z))
        edges.push(side(board, false).translate(x, y, z))
        // An iron arm from the shop front, and two rods the board hangs from.
        iron.push(new THREE.BoxGeometry(0.05, 0.05, BLADE.out + 0.1).translate(x, BLADE.armY, out * (BLADE.front - BLADE.out / 2)))
        for (const k of [-1, 1]) iron.push(new THREE.BoxGeometry(0.02, BLADE.armY - BLADE.top, 0.02).translate(x, (BLADE.armY + BLADE.top) / 2, z + (k * BLADE.depth) / 2.6))
      })
      return {
        boards: mergeGeometries(boards)!,
        faces: mergeGeometries(faces)!,
        edges: mergeGeometries(edges)!,
        iron: mergeGeometries(iron)!,
        flat: new THREE.MeshStandardMaterial({ map: flat.map, transparent: true, roughness: 0.8, depthWrite: false }),
        hung: new THREE.MeshStandardMaterial({ map: hung.map, emissiveMap: hung.map, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.85 }),
        wood: new THREE.MeshStandardMaterial({ color: '#3a2414', roughness: 0.8 }),
        metal: new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.5, metalness: 0.6 }),
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, arabic, fontsReady],
  )
  useEffect(
    () => () => {
      for (const g of [made.boards, made.faces, made.edges, made.iron]) g.dispose()
      for (const m of [made.flat, made.hung, made.wood, made.metal]) {
        m.map?.dispose()
        m.dispose()
      }
    },
    [made],
  )
  return (
    <>
      <mesh geometry={made.boards} material={made.flat} />
      <mesh geometry={made.faces} material={made.hung} castShadow />
      <mesh geometry={made.edges} material={made.wood} castShadow />
      <mesh geometry={made.iron} material={made.metal} />
    </>
  )
}

export function Pasar() {
  const gltf = useGLTF(PASAR_MODEL)
  const scene = useMemo(() => {
    const scene = wallsAndThings(gltf.scene)
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      mesh.receiveShadow = true
    })
    return scene
  }, [gltf])
  useGrain(scene, undefined, 'pasar')
  const phase = usePhase()
  useEffect(() => {
    shopLamps.value = SHOP_LAMPS[phase]
    // The other cities have no such shops.
    return () => {
      shopLamps.value = 0
    }
  }, [phase])
  return (
    <group position={[PASAR.x, 0, PASAR.z]} rotation-y={PASAR.rotY}>
      <primitive object={scene} dispose={null} />
      <Signs />
    </group>
  )
}

useGLTF.preload(PASAR_MODEL)
