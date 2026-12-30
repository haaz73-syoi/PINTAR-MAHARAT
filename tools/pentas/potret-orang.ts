/*
 * Portraits for the dialogue box (public/dialog/orang): everyone the traveller speaks with, in the very
 * model and colours they have in the game, and the four travellers, turned a little to the words beside
 * them. The background is left clear; the box puts the evening town behind.
 * npx vite --port 4190, then: node tools/pentas/potret-orang.cjs <folder>
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { CHARACTERS } from '../../src/world/madinah/characters'
import { STORY, type ModelId, type Tones } from '../../src/world/madinah/ramai'
import NPC from '../../src/world/madinah/npc.json'
import { SEMUA } from '../../src/world/misi/orang'

const [W, H] = [656, 800]

/** Head and shoulders: how much of the figure is in the picture (m of the model), where its middle lies over the head bone, degrees turned. */
interface Bidik {
  tinggi: number
  atas: number
  pusing: number
}
const BIDIK: Record<string, Bidik> = {
  orang: { tinggi: 0.5, atas: 0.035, pusing: -22 },
  salim: { tinggi: 0.7, atas: -0.07, pusing: -22 },
  watak: { tinggi: 0.52, atas: 0.055, pusing: -20 },
  // The big head and the turban need more room over them.
  hamzah: { tinggi: 0.58, atas: 0.065, pusing: -20 },
  idris: { tinggi: 0.6, atas: 0.075, pusing: -18 },
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const files = new Map<string, Promise<Awaited<ReturnType<typeof loader.loadAsync>>>>()
const ambil = (url: string) => {
  let f = files.get(url)
  if (!f) files.set(url, (f = loader.loadAsync(url)))
  return f
}

const rgb = (hex?: string) => (hex ? new THREE.Vector4(...new THREE.Color(hex).toArray(), 0.94) : new THREE.Vector4(1, 1, 1, 0))

/** The colouring of Ramai.tsx: robe, second cloth and skin, by the model's own mask. */
function warnai(mat: THREE.MeshStandardMaterial, mask: THREE.Texture, light: number[], tones: Tones, bare: boolean) {
  mat.vertexColors = false
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { mask: { value: mask }, light: { value: new THREE.Vector3(...light) }, uRobe: { value: rgb(tones.robe) }, uCloth: { value: rgb(tones.cloth) }, uSkin: { value: tones.skin ?? 1 }, uBare: { value: bare ? 1 : 0 } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float _barang;\nuniform float uBare;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= step(_barang * uBare, 0.5);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mask;\nuniform vec3 light;\nuniform vec4 uRobe;\nuniform vec4 uCloth;\nuniform float uSkin;').replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec3 part = texture2D(mask, vMapUv).rgb;
      float lit = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      diffuseColor.rgb = mix(diffuseColor.rgb, uRobe.rgb * min(lit / light.x, 1.6), part.r * uRobe.a);
      diffuseColor.rgb = mix(diffuseColor.rgb, uCloth.rgb * min(lit / light.y, 1.6), part.g * uCloth.a);
      diffuseColor.rgb *= mix(1., uSkin, part.b);`,
    )
  }
}

async function potret(url: string, bidik: Bidik, warna?: { model: ModelId; tones: Tones; bare: boolean }) {
  const gltf = await ambil(url)
  const scene = new THREE.Scene()
  scene.add(gltf.scene, new THREE.HemisphereLight('#eef0f0', '#8d8076', 1.35))
  const key = new THREE.DirectionalLight('#fff3e2', 2.1)
  key.position.set(-1.5, 1.9, 3)
  const rim = new THREE.DirectionalLight('#ffdcae', 1.7)
  rim.position.set(2.6, 1.8, -1.9)
  scene.add(key, rim)
  const clip = gltf.animations.find((a) => /^(idle|talk)/i.test(a.name)) ?? gltf.animations[0]
  let mixer: THREE.AnimationMixer | undefined
  if (clip) {
    mixer = new THREE.AnimationMixer(gltf.scene)
    mixer.clipAction(clip).play()
    mixer.update(0.01)
  }
  const asal = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>()
  if (warna) {
    const mask = await new THREE.TextureLoader().loadAsync(`/models/npc/${warna.model}-topeng.webp`)
    mask.flipY = false
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.visible = m.name === 'L0'
      if (!m.visible) return
      asal.set(m, m.material)
      const mat = (m.material as THREE.MeshStandardMaterial).clone()
      warnai(mat, mask, (NPC as unknown as Record<string, { terang: number[] }>)[warna.model].terang, warna.tones, warna.bare)
      m.material = mat
      m.frustumCulled = false
    })
  }
  scene.updateMatrixWorld(true)
  let kepala: THREE.Object3D | undefined
  gltf.scene.traverse((o) => {
    if (!kepala && /head/i.test(o.name) && !/end|top/i.test(o.name) && (o as THREE.Bone).isBone) kepala = o
  })
  const box = new THREE.Box3().setFromObject(gltf.scene)
  const at = kepala ? kepala.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y - 0.2, (box.min.z + box.max.z) / 2)
  // The figure's own height sets the size of the picture, so a child fills it as a man does.
  const k = (box.max.y - box.min.y) / 1.75
  const mata = new THREE.Vector3(at.x, at.y + bidik.atas * k, at.z)
  const camera = new THREE.PerspectiveCamera(18, W / H, 0.1, 30)
  const jauh = (bidik.tinggi * k) / (2 * Math.tan((9 * Math.PI) / 180))
  const a = (bidik.pusing * Math.PI) / 180
  camera.position.set(mata.x + jauh * Math.sin(a), mata.y + jauh * 0.02, mata.z + jauh * Math.cos(a))
  camera.lookAt(mata)
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  gl.setClearColor(0, 0)
  gl.setSize(W, H)
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = 0.94
  await gl.compileAsync(scene, camera)
  gl.render(scene, camera)
  const png = gl.domElement.toDataURL('image/png')
  gl.dispose()
  mixer?.stopAllAction()
  for (const [m, mat] of asal) m.material = mat
  return png
}

;(window as unknown as { senarai: unknown }).senarai = () => [...Object.keys(CHARACTERS), 'kurma', ...STORY.map((q) => q.id), ...SEMUA.map((q) => q.id)]
;(window as unknown as { potret: unknown }).potret = async (id: string) => {
  if (id in CHARACTERS) return potret(CHARACTERS[id as keyof typeof CHARACTERS].url, BIDIK[id] ?? BIDIK.watak)
  if (id === 'kurma') return potret('/models/npc/salim.glb', BIDIK.salim)
  const q = STORY.find((s) => s.id === id) ?? SEMUA.find((s) => s.id === id)!
  return potret(`/models/npc/${q.model}.glb`, BIDIK.orang, { model: q.model, tones: q.tones ?? {}, bare: q.model !== 'sulaiman' })
}
