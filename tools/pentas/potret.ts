/*
 * Portraits of the four travellers for the HUD, taken of the very models the game plays with.
 * npx vite --port 4190, then: node tools/pentas/potret.cjs <folder>; PNG → WebP (public/hud).
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { CHARACTERS } from '../../src/world/madinah/characters'

const SIZE = 640

async function portrait(id: keyof typeof CHARACTERS) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(CHARACTERS[id].url)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#b99a6c')
  scene.add(gltf.scene, new THREE.HemisphereLight('#f3e6cf', '#8a6a48', 2.1))
  const key = new THREE.DirectionalLight('#ffe6bd', 2.9)
  key.position.set(1.6, 2.4, 2.6)
  const rim = new THREE.DirectionalLight('#ffd08a', 1.5)
  rim.position.set(-2, 1.6, -1.5)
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
  const eye = new THREE.Vector3(at.x, at.y + tall * 0.41, at.z)
  const camera = new THREE.PerspectiveCamera(20, 1, 0.1, 20)
  const far = (tall * 1.5) / (2 * Math.tan((10 * Math.PI) / 180))
  camera.position.set(eye.x - far * 0.1, eye.y + far * 0.03, eye.z + far * 0.995)
  camera.lookAt(eye)
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  gl.setSize(SIZE, SIZE)
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = 0.92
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
