import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { TALL, WIDE, drawLands, drawRoad } from '../../ui/world/rantau'
import { usePhase } from '../madinah/cahaya'

/*
 * The travellers' board: a parchment map of the seven cities under a little roof of planks, by the
 * caravans in every city. Here one chooses where to go next (ui/world/Rantau.tsx).
 */
const WOOD = { map: '/textures/madinah/rough_wood_diff.webp', normalMap: '/textures/madinah/rough_wood_nor_gl.webp' }
/** The parchment, in metres. */
const [W, H] = [2.1, 1.4]
const MIDDLE = 1.62

function plank(w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  // The grain runs along the longest side, a metre of wood to a picture.
  const uv = g.getAttribute('uv')
  const pos = g.getAttribute('position')
  const n = g.getAttribute('normal')
  const upright = h > w
  for (let i = 0; i < uv.count; i++) {
    const side = Math.abs(n.getX(i)) > 0.5 ? pos.getZ(i) : pos.getX(i)
    const other = Math.abs(n.getY(i)) > 0.5 ? pos.getZ(i) : pos.getY(i)
    uv.setXY(i, (upright ? side : other) * 0.7 + x * 0.31 + y * 0.17, (upright ? other : side) * 0.7 + y * 0.23)
  }
  return g.rotateX(tilt).translate(x, y, z)
}

function carpentry() {
  const parts: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    parts.push(plank(0.14, 2.75, 0.14, s * (W / 2 + 0.2), 1.375, 0))
    // A foot across each post, so it stands.
    parts.push(plank(0.2, 0.14, 0.9, s * (W / 2 + 0.2), 0.07, 0))
    // The two slopes of the roof, a board each side, and its fascia.
    parts.push(plank(W + 1, 0.045, 0.5, 0, 2.72, s * 0.215, s * 0.5))
  }
  parts.push(plank(W + 0.5, 0.1, 0.1, 0, 2.5, 0), plank(W + 1.04, 0.07, 0.09, 0, 2.86, 0))
  // The board: five planks, and a frame that stands a little proud on both faces.
  for (let i = 0; i < 5; i++) parts.push(plank(W + 0.28, H / 5 + 0.045, 0.05, 0, MIDDLE + (i - 2) * (H / 5 + 0.05), 0))
  for (const s of [-1, 1]) {
    parts.push(plank(W + 0.3, 0.075, 0.115, 0, MIDDLE + s * (H / 2 + 0.09), 0))
    parts.push(plank(0.075, H + 0.25, 0.115, s * (W / 2 + 0.1), MIDDLE, 0))
  }
  return mergeGeometries(parts)!
}

/** Where the lamps hang: one before each face, at the end of the roof. */
const LAMPS: [number, number, number][] = [[1.44, 2.18, 0.3], [-1.44, 2.18, -0.3]]

/** Two small oil lamps on chains: their brass, and their glass. */
function lanterns() {
  const brass: THREE.BufferGeometry[] = []
  const glass: THREE.BufferGeometry[] = []
  for (const [x, y, z] of LAMPS) {
    brass.push(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6).translate(x, y + 0.3, z))
    brass.push(new THREE.CylinderGeometry(0.02, 0.098, 0.09, 12).translate(x, y + 0.15, z))
    brass.push(new THREE.CylinderGeometry(0.075, 0.05, 0.05, 12).translate(x, y - 0.13, z))
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) * (Math.PI / 2)
      brass.push(new THREE.CylinderGeometry(0.006, 0.006, 0.23, 5).translate(x + Math.cos(a) * 0.076, y, z + Math.sin(a) * 0.076))
    }
    glass.push(new THREE.CylinderGeometry(0.068, 0.058, 0.215, 12).translate(x, y, z))
  }
  return { brass: mergeGeometries(brass)!, glass: mergeGeometries(glass)! }
}
/** How bright the glass burns, and how much of its light lies on the parchment. */
const BURN = { day: [0, 0], dusk: [1.5, 0.2], night: [2.3, 0.4] } as const

export function Papan({ at, turn }: { at: [number, number, number]; turn: number }) {
  const wood = useTexture(WOOD)
  const phase = usePhase()
  const { frame, timber, sheet, paper, brass, metal, glass, flame } = useMemo(() => {
    const map = wood.map.clone()
    map.colorSpace = THREE.SRGBColorSpace
    const normalMap = wood.normalMap.clone()
    for (const t of [map, normalMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 4
      t.needsUpdate = true
    }
    const big = drawLands()
    drawRoad(big.getContext('2d')!)
    // Half the size is plenty on a board out in the street.
    const small = document.createElement('canvas')
    small.width = WIDE / 2
    small.height = TALL / 2
    const ctx = small.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(big, 0, 0, small.width, small.height)
    const picture = new THREE.CanvasTexture(small)
    picture.colorSpace = THREE.SRGBColorSpace
    picture.anisotropy = 8
    const front = new THREE.PlaneGeometry(W, H).translate(0, MIDDLE, 0.034)
    const lamp = lanterns()
    return {
      brass: lamp.brass,
      glass: lamp.glass,
      metal: new THREE.MeshStandardMaterial({ color: '#7d5f30', metalness: 0.55, roughness: 0.42 }),
      flame: new THREE.MeshStandardMaterial({ color: '#d9bd86', roughness: 0.3, emissive: '#ffab4e' }),
      frame: carpentry(),
      timber: new THREE.MeshStandardMaterial({ map, normalMap, color: '#b08a62', roughness: 0.88 }),
      sheet: mergeGeometries([front, front.clone().rotateY(Math.PI)])!,
      paper: new THREE.MeshStandardMaterial({ map: picture, roughness: 0.92, emissive: '#ffb469', emissiveMap: picture, emissiveIntensity: 0 }),
    }
  }, [wood])
  useEffect(
    () => () => {
      for (const m of [timber, paper, metal, flame]) {
        m.map?.dispose()
        m.normalMap?.dispose()
        m.dispose()
      }
      for (const g of [frame, sheet, brass, glass]) g.dispose()
    },
    [frame, sheet, timber, paper, brass, metal, glass, flame],
  )
  const [burn, onPaper] = BURN[phase]
  return (
    <group position={at} rotation-y={turn}>
      <mesh geometry={frame} material={timber} castShadow receiveShadow />
      <mesh geometry={sheet} material={paper} material-emissiveIntensity={onPaper} receiveShadow />
      <mesh geometry={brass} material={metal} castShadow />
      <mesh geometry={glass} material={flame} material-emissiveIntensity={burn} />
    </group>
  )
}
