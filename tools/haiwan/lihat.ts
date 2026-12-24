/* A quick look at one animal in the game's day light, without the game. See lihat.cjs. */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { dress } from '../../src/world/madinah/bulu'

async function show(url: string, clip: string, at: number, shots: number[][], hide: string, fur: boolean, flow: number, time: number, film = 0, stride = 0) {
  const tl = new THREE.TextureLoader()
  const [gltf, hair, dots, strands] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url),
    ...['bulu', 'titik', 'rambut'].map((n) => tl.loadAsync(`/textures/haiwan/${n}.webp`)),
  ])
  for (const t of [hair, dots]) t.wrapS = t.wrapT = THREE.RepeatWrapping
  strands.colorSpace = THREE.SRGBColorSpace
  strands.flipY = false
  for (const t of [hair, dots, strands]) t.anisotropy = 8
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#9fc3e2')
  scene.fog = null
  const root = gltf.scene
  root.traverse((o) => {
    o.receiveShadow = true
    o.castShadow = !((o as THREE.Mesh).material as THREE.Material | undefined)?.name.endsWith('_Rambut')
    o.frustumCulled = false
    if (hide && o.name.startsWith(hide)) o.visible = false
  })
  const { shells, hair: motion } = dress(root, { hair, dots, strands })
  motion.uFlow.value = flow
  motion.uTime.value = time
  motion.uBeat.value = time * 9
  for (const s of shells) { s.visible = fur; s.frustumCulled = false }
  scene.add(root)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: '#c8ae87', roughness: 1 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const sun = new THREE.DirectionalLight('#fff0d4', 2.6)
  sun.position.set(6, 9, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.02
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 })
  scene.add(floor, sun, new THREE.HemisphereLight('#c9dcef', '#c49a6c', 1.2))
  if (clip) {
    const mixer = new THREE.AnimationMixer(root)
    mixer.clipAction(THREE.AnimationClip.findByName(gltf.animations, clip)).play()
    mixer.setTime(at)
  }
  const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  gl.shadowMap.enabled = true
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = 0.86
  const [w, h] = [760, 560]
  gl.setSize(w, h)
  const out = document.createElement('canvas')
  out.width = w * 2
  out.height = h * Math.ceil(shots.length / 2)
  const g = out.getContext('2d')!
  if (film) {
    // One gallop, frame by frame: a strip of small pictures.
    const [x, y, z, tx, ty, tz, fov] = shots[0]
    const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100)
    cam.position.set(x, y, z)
    cam.lookAt(tx, ty, tz)
    const mixer = new THREE.AnimationMixer(root)
    const run = THREE.AnimationClip.findByName(gltf.animations, clip)
    mixer.clipAction(run).play()
    const frames: string[] = []
    // stride: metres covered by one loop. The animal then really walks on, over marks on the ground.
    if (stride) for (let k = -4; k < 40; k++) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.012, 0.05), new THREE.MeshStandardMaterial({ color: '#7d6646' }))
      mark.position.z = k * 0.5
      scene.add(mark)
    }
    for (let i = 0; i < film; i++) {
      mixer.setTime((i / 20) % run.duration)
      root.position.z = (i / 20 / run.duration) * stride
      cam.position.z = z + root.position.z
      motion.uTime.value = i / 20
      motion.uBeat.value = ((i / 20) / run.duration) * Math.PI * 2
      gl.render(scene, cam)
      frames.push(gl.domElement.toDataURL('image/jpeg', 0.9))
    }
    return frames
  }
  shots.forEach(([x, y, z, tx, ty, tz, fov], i) => {
    const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 100)
    cam.position.set(x, y, z)
    cam.lookAt(tx, ty, tz)
    gl.render(scene, cam)
    g.drawImage(gl.domElement, (i % 2) * w, Math.floor(i / 2) * h)
  })
  return out.toDataURL('image/jpeg', 0.92)
}
Object.assign(window, { lihat: show })
