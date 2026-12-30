/*
 * Portraits of the four travellers for the HUD, taken of the very models the game plays with:
 * nearly from the front, daylight, a grey backdrop (the owner's picture of 24 Dec 2026).
 * npx vite --port 4190, then: node tools/pentas/potret.cjs <folder>; PNG → WebP (public/hud).
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { CHARACTERS } from '../../src/world/madinah/characters'

const SIZE = 640
/** Degrees round to the side; how high the middle of the picture sits on the head. */
const TURN = Number(new URLSearchParams(window.location.search).get('pusing') ?? -8)
const AIM = { hamzah: 0.47, idris: 0.47, umar: 0.47, asiah: 0.45 } as const
/** How much of the picture's height the head takes: the smaller, the farther away. */
const ROOM = { hamzah: 1.36, idris: 1.46, umar: 1.36, asiah: 1.3 } as const

/** A painter's grey, lighter behind the lit side of the face. */
function backdrop() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const f = g.createRadialGradient(92, 84, 10, 128, 128, 190)
  f.addColorStop(0, '#a3aeae')
  f.addColorStop(0.55, '#76827f')
  f.addColorStop(1, '#4d5856')
  g.fillStyle = f
  g.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

async function portrait(id: keyof typeof CHARACTERS) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(CHARACTERS[id].url)
  const scene = new THREE.Scene()
  scene.background = backdrop()
  scene.add(gltf.scene, new THREE.HemisphereLight('#e2eaf0', '#8b847c', 1.9))
  const key = new THREE.DirectionalLight('#f4f3f0', 2.7)
  key.position.set(1.9, 1.7, 3)
  const rim = new THREE.DirectionalLight('#d5e6f2', 1.8)
  rim.position.set(-2.4, 1.6, -1.8)
  scene.add(key, rim)
  // Standing at ease.
  const idle = gltf.animations.find((a) => /idle/i.test(a.name)) ?? gltf.animations[0]
  if (idle) {
    const mixer = new THREE.AnimationMixer(gltf.scene)
    mixer.clipAction(idle).play()
    mixer.update(0.01)
  }
  scene.updateMatrixWorld(true)
  let head: THREE.Object3D | undefined
  gltf.scene.traverse((o) => {
    if (!head && /head/i.test(o.name) && !/end|top/i.test(o.name) && (o as THREE.Bone).isBone) head = o
  })
  const at = head!.getWorldPosition(new THREE.Vector3())
  const box = new THREE.Box3().setFromObject(gltf.scene)
  const tall = box.max.y - at.y
  const eye = new THREE.Vector3(at.x, at.y + tall * AIM[id], at.z)
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 20)
  const far = (tall * ROOM[id]) / (2 * Math.tan((10 * Math.PI) / 180))
  const turn = (TURN * Math.PI) / 180
  camera.position.set(eye.x + far * Math.sin(turn), eye.y - far * 0.05, eye.z + far * Math.cos(turn))
  camera.lookAt(eye)
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  gl.setSize(SIZE, SIZE)
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = 1.02
  await gl.compileAsync(scene, camera)
  gl.render(scene, camera)
  const png = gl.domElement.toDataURL('image/png')
  gl.dispose()
  return { id, png, clips: gltf.animations.map((a) => a.name).join(' '), head: head!.name }
}

;(window as unknown as { potret: unknown }).potret = async () => {
  const out = []
  for (const id of Object.keys(CHARACTERS) as (keyof typeof CHARACTERS)[]) out.push(await portrait(id))
  return out
}
