/* Banding gerakan lama dan baharu, sebelah-menyebelah, di atas tanah yang benar-benar dilalui. Lihat lihat.cjs. */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { addRobe } from '../../src/world/madinah/robe'

type Satu = { url: string; klip: string; jarak: number; robe: number; skala: number }
type Pilih = { orang: Satu[]; kamera: number[][]; laju: number; lebar: number; tinggi: number }

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
async function siap(p: Pilih) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setSize(p.lebar * p.kamera.length, p.tinggi * p.orang.length)
  renderer.shadowMap.enabled = true
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.setScissorTest(true)
  document.body.append(renderer.domElement)
  const pentas = await Promise.all(p.orang.map(async (o) => {
    const g = await loader.loadAsync(o.url)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#a9c6dc')
    const root = new THREE.Group()
    g.scene.scale.setScalar(o.skala)
    g.scene.traverse((m) => { m.castShadow = true; m.frustumCulled = false; if (/^Icosphere/.test(m.name)) m.visible = false })
    root.add(g.scene)
    const grid = document.createElement('canvas'); grid.width = grid.height = 256
    const c = grid.getContext('2d')!; c.fillStyle = '#cbb18a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#b89c72'; c.fillRect(0, 0, 256, 6); c.fillRect(0, 0, 6, 256); c.fillStyle = '#c1a67d'; c.fillRect(0, 128, 256, 3); c.fillRect(128, 0, 3, 256)
    const map = new THREE.CanvasTexture(grid); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(200, 200); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
    const lantai = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map, roughness: 1 }))
    lantai.rotation.x = -Math.PI / 2; lantai.receiveShadow = true
    const sun = new THREE.DirectionalLight('#fff0d4', 2.8); sun.position.set(3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.02
    Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 })
    root.add(sun, sun.target)
    scene.add(root, lantai, new THREE.HemisphereLight('#d5e4f2', '#c49a6c', 1.5))
    const mixer = new THREE.AnimationMixer(g.scene)
    const robe = addRobe(g.scene)
    const aksi: Record<string, THREE.AnimationAction> = {}
    for (const a of g.animations) { const x = mixer.clipAction(a); x.play(); x.timeScale = 0; x.setEffectiveWeight(0); aksi[a.name] = x }
    return { o, scene, root, mixer, robe, aksi, fasa: 0, s: 0 }
  }))
  const cam = new THREE.PerspectiveCamera(30, p.lebar / p.tinggi, 0.05, 200)
  const win = window as unknown as { lukis: (t: number, mod?: string) => string }
  /** mod: 'klip' (klip itu sahaja pada laju tetap) */
  win.lukis = (t) => {
    pentas.forEach((q, i) => {
      const s = p.laju * t
      q.root.position.z = s
      for (const n in q.aksi) q.aksi[n].setEffectiveWeight(n === q.o.klip ? 1 : 0)
      const a = q.aksi[q.o.klip]
      const f = p.laju ? (s / (q.o.jarak * q.o.skala)) % 1 : (t / a.getClip().duration) % 1
      a.time = f * a.getClip().duration
      q.robe?.(q.o.robe, 1)
      q.mixer.update(0)
      p.kamera.forEach((k, j) => {
        cam.position.set(k[0], k[1], k[2] + s); cam.fov = k[6]; cam.lookAt(k[3], k[4], k[5] + s); cam.updateProjectionMatrix()
        const y = p.tinggi * (p.orang.length - 1 - i)
        renderer.setViewport(j * p.lebar, y, p.lebar, p.tinggi); renderer.setScissor(j * p.lebar, y, p.lebar, p.tinggi)
        renderer.render(q.scene, cam)
      })
    })
    return renderer.domElement.toDataURL('image/jpeg', 0.92)
  }
}
void smooth
;(window as unknown as { siap: typeof siap }).siap = siap
