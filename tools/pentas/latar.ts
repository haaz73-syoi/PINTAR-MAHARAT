/*
 * Takes the picture of Masjid Nabawi that stands behind the character selection court, from the same
 * Blender models as the game (public/models/masjid). Run with tools/pentas/ambil.cjs.
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GATES, GATE_FAR_MODEL, MASJID, MASJID_MODEL } from '../../src/world/madinah/masjid'
import { lay } from '../../src/world/madinah/plaster'
import { NABAWI, STAGE_EYE, STAGE_LIGHT as L, STAGE_SUN } from '../../src/world/pentasLight'

const WIDTH = 4096
/** The picture hangs on an upright plane at this z in the court. */
const PLANE = -150

async function take() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [masjid, gate, grain] = await Promise.all([
    loader.loadAsync(MASJID_MODEL),
    loader.loadAsync(GATE_FAR_MODEL),
    new THREE.TextureLoader().loadAsync('/textures/madinah/plaster_halus_nrm.webp'),
  ])
  lay(grain, [masjid.scene, gate.scene])
  for (const o of masjid.scene.children) if (o.name.startsWith('Dalam')) o.visible = false
  const place = new THREE.Group()
  place.position.set(NABAWI.side, 0, NABAWI.back)
  place.rotation.y = NABAWI.turn
  place.add(masjid.scene)
  for (const g of GATES) {
    const one = gate.scene.clone(true)
    one.position.set(g.x, 0, g.z - MASJID.centreZ)
    one.rotation.y = g.rotY
    place.add(one)
  }
  place.traverse((o) => void (o.castShadow = o.receiveShadow = true))
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(L.fog, L.fogDensity)
  scene.add(place, new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity * 1.25))
  const sun = new THREE.DirectionalLight(L.sun, L.sunIntensity)
  sun.position.copy(STAGE_SUN).setLength(200).add(place.position)
  sun.target.position.copy(place.position)
  sun.castShadow = true
  sun.shadow.mapSize.set(8192, 8192)
  sun.shadow.normalBias = 0.05
  sun.shadow.bias = -0.0003
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 420 })
  scene.add(sun, sun.target)
  scene.updateMatrixWorld(true)

  // What the eye sees of the masjid, laid on the plane.
  let [x0, x1, y1] = [Infinity, -Infinity, -Infinity]
  const v = new THREE.Vector3()
  place.traverseVisible((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    mesh.geometry.computeBoundingBox()
    const b = mesh.geometry.boundingBox!
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(mesh.matrixWorld)
      const k = (STAGE_EYE.z - PLANE) / (STAGE_EYE.z - v.z)
      x0 = Math.min(x0, STAGE_EYE.x + (v.x - STAGE_EYE.x) * k)
      x1 = Math.max(x1, STAGE_EYE.x + (v.x - STAGE_EYE.x) * k)
      y1 = Math.max(y1, STAGE_EYE.y + (v.y - STAGE_EYE.y) * k)
    }
  })
  const rect = { x0: Math.floor(x0) - 1, x1: Math.ceil(x1) + 1, y0: 0, y1: Math.ceil(y1) + 1, z: PLANE }
  const height = Math.round((WIDTH * (rect.y1 - rect.y0)) / (rect.x1 - rect.x0))
  const near = 20
  const s = near / (STAGE_EYE.z - PLANE)
  const camera = new THREE.PerspectiveCamera()
  camera.position.copy(STAGE_EYE)
  camera.updateMatrixWorld(true)
  camera.projectionMatrix.makePerspective((rect.x0 - STAGE_EYE.x) * s, (rect.x1 - STAGE_EYE.x) * s, (rect.y1 - STAGE_EYE.y) * s, (rect.y0 - STAGE_EYE.y) * s, near, 500)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  gl.setSize(WIDTH, height)
  gl.shadowMap.enabled = true
  gl.shadowMap.type = THREE.PCFShadowMap
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = L.exposure
  gl.setClearColor(0, 0)
  gl.render(scene, camera)
  return { rect, height, png: gl.domElement.toDataURL('image/png') }
}

Object.assign(window, { ambil: take })
