import { useMemo, type RefObject } from 'react'
import * as THREE from 'three'

/*
 * The round stone platform each character stands on in the selection scene, built in three.js: a
 * stepped and moulded marble drum, a gold band that lights when its character is chosen, and an
 * eight-pointed star inlaid on top (which also shows the turning).
 */
export const PLATFORM_HEIGHT = 0.3
const TOP = 0.6

/** The top: marble with two rings and an interlaced eight-pointed star in gold and lapis. */
function paintTop() {
  const n = 1024
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')!
  const mid = n / 2
  g.fillStyle = '#e9dfcc'
  g.fillRect(0, 0, n, n)
  // Soft veins.
  let seed = 11
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = r() > 0.5 ? 'rgb(150 128 100 / 0.10)' : 'rgb(255 250 240 / 0.28)'
    g.lineWidth = 1 + r() * 5
    g.beginPath()
    let x = r() * n
    let y = r() * n
    g.moveTo(x, y)
    for (let k = 0; k < 7; k++) g.lineTo((x += (r() - 0.35) * 130), (y += (r() - 0.4) * 110))
    g.stroke()
  }
  const star = (radius: number) => {
    g.beginPath()
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      const q = i % 2 ? radius * 0.765 : radius
      g.lineTo(mid + Math.sin(a) * q, mid - Math.cos(a) * q)
    }
    g.closePath()
  }
  const circle = (radius: number, width: number, colour: string) => {
    g.beginPath()
    g.arc(mid, mid, radius, 0, Math.PI * 2)
    g.lineWidth = width
    g.strokeStyle = colour
    g.stroke()
  }
  circle(mid * 0.93, 10, '#b98f3e')
  circle(mid * 0.86, 34, '#24406f')
  circle(mid * 0.79, 8, '#b98f3e')
  // Small stars along the blue band.
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    g.save()
    g.translate(mid + Math.sin(a) * mid * 0.86, mid - Math.cos(a) * mid * 0.86)
    g.rotate(a)
    g.fillStyle = '#e4c274'
    for (const turn of [0, Math.PI / 4]) {
      g.save()
      g.rotate(turn)
      g.fillRect(-8, -8, 16, 16)
      g.restore()
    }
    g.restore()
  }
  star(mid * 0.74)
  g.fillStyle = '#24406f'
  g.fill()
  g.lineWidth = 9
  g.strokeStyle = '#b98f3e'
  g.stroke()
  star(mid * 0.6)
  g.fillStyle = '#efe6d5'
  g.fill()
  g.lineWidth = 6
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function create() {
  const v = (x: number, y: number) => new THREE.Vector2(x, y)
  const drum = new THREE.LatheGeometry(
    [
      v(0.74, 0), v(0.74, 0.075), v(0.73, 0.085), v(0.68, 0.087), v(0.672, 0.095), v(0.665, 0.115), v(0.645, 0.13),
      v(0.622, 0.14), v(0.612, 0.155), v(0.61, 0.215), v(0.622, 0.232), v(0.645, 0.243), v(0.655, 0.258), v(0.653, 0.28),
      v(0.64, 0.294), v(0.62, PLATFORM_HEIGHT), v(TOP, PLATFORM_HEIGHT),
    ],
    96,
  )
  const top = new THREE.CircleGeometry(TOP, 96).rotateX(-Math.PI / 2)
  const band = new THREE.CylinderGeometry(0.616, 0.616, 0.03, 96, 1, true)
  const studs = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.017), undefined, 32)
  const m = new THREE.Matrix4()
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    studs.setMatrixAt(i, m.makeTranslation(Math.sin(a) * 0.7, 0.088, Math.cos(a) * 0.7))
  }
  return {
    drum,
    top,
    band,
    studs,
    marble: new THREE.MeshStandardMaterial({ color: '#e6dac4', roughness: 0.62 }),
    inlay: new THREE.MeshStandardMaterial({ map: paintTop(), roughness: 0.9 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d5a94e', metalness: 0.9, roughness: 0.3 }),
  }
}

let made: ReturnType<typeof create> | null = null
/** Made once and shared by every platform. */
function pieces() {
  made ??= create()
  return made
}

export function Platform({ ring }: { ring: RefObject<THREE.MeshStandardMaterial | null> }) {
  const p = useMemo(() => pieces(), [])
  return (
    <group>
      <mesh geometry={p.drum} material={p.marble} castShadow receiveShadow />
      <mesh geometry={p.top} material={p.inlay} position-y={PLATFORM_HEIGHT} receiveShadow />
      <mesh geometry={p.band} position-y={0.185}>
        <meshStandardMaterial ref={ring} color="#d5a94e" metalness={0.8} roughness={0.35} emissive="#ffb64a" emissiveIntensity={0.15} />
      </mesh>
      <instancedMesh args={[p.studs.geometry, p.gold, 32]} instanceMatrix={p.studs.instanceMatrix} />
    </group>
  )
}
