// Uji GLB secara tempatan. Tiada renderer, akaun, mikrofon atau akses rangkaian.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { AnimationMixer, PropertyBinding, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { TwoBoneIK } from 'three-procedural-locomotion'
import { Vehicle, ArriveBehavior, Vector3 as Point } from 'yuka'
import { TalkingHead } from '@met4citizen/talkinghead'

const models = [
  ...['hamzah', 'idris', 'umar', 'asiah'].map(name => 'watak/' + name + '-v3'),
  ...['imran', 'nabil', 'sulaiman', 'gading', 'purdah', 'hitam'].map(name => 'npc/' + name),
]

// Baca animasi dan rangka sebenar, langkau imej yang perlukan DOM.
async function loadModel(name) {
  const data = await readFile(new URL('../../public/models/' + name + '.glb', import.meta.url))
  assert.equal(data.toString('ascii', 0, 4), 'glTF')
  assert.equal(data.readUInt32LE(4), 2)
  assert.equal(data.readUInt32LE(8), data.length)
  const header = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
  assert(!header.buffers.some(b => b.uri), 'GLB mesti kendiri')
  const reader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  reader.register(parser => ({ name: 'rawi_no_images', beforeRoot() {
    parser.json.materials = (parser.json.materials ?? []).map(() => ({}))
  } }))
  const {scene, animations} = await reader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
  return {scene, animations, header}
}

const position = node => node.getWorldPosition(new Vector3())
function legTest(scene, side) {
  const [rootBone, middleBone, endBone] = ['thigh','shin','foot'].map(
    name => scene.getObjectByName(PropertyBinding.sanitizeNodeName(name + '.' + side)))
  assert(rootBone?.isBone && middleBone?.parent === rootBone && endBone?.parent === middleBone, 'Rangka kaki ' + side)
  const hip = position(rootBone)
  const ankle = position(endBone)
  const target = ankle.clone().lerp(hip, 0.07)
  const poleTarget = position(middleBone).add(new Vector3(0, 0, 1))
  const result = new TwoBoneIK().solve({rootBone, middleBone, endBone, target, poleTarget})
  const error = position(endBone).distanceTo(target)
  assert(result.reachable && error < 0.001, 'IK gagal ' + side + ' ' + error)
  return error
}

async function probe(name) {
  const {scene, animations, header} = await loadModel(name)
  const mixer = new AnimationMixer(scene)
  const clips = name.startsWith('watak/') ? ['Idle','Walk','Brisk','Jog','Run'] : ['Idle','Walk','Talk','Fold','Hoe','Sort','Carry','Brisk','Run']
  let samples = 0
  for (const key of clips) {
    const clip = animations.find(a => a.name === key)
    assert(clip && clip.duration > 0 && clip.validate(), name + ' klip ' + key)
    const action = mixer.clipAction(clip).play()
    const frames = Math.ceil(clip.duration * 30)
    for (let i = 0; i < frames; i++) {
      action.time = i * clip.duration / frames
      mixer.update(0)
      scene.updateMatrixWorld(true)
      scene.traverse(n => { if (n.isBone) assert(n.matrixWorld.elements.every(Number.isFinite), 'Pose tidak sah') })
      samples++
    }
    action.stop()
  }
  mixer.uncacheRoot(scene)
  scene.updateMatrixWorld(true)
  const errors = ['L','R'].map(side => legTest(scene, side))
  const morphs = Math.max(0, ...header.meshes.flatMap(m => m.primitives.map(p => p.targets?.length ?? 0)))
  return { model: name, clips: clips.length, samples, morphs, IK: errors.length, maxIKError: Math.max(...errors) }
}

function checkTools() {
  const npc = new Vehicle()
  const target = new Point(0, 0, 3)
  npc.steering.add(new ArriveBehavior(target, 1, 0.05))
  for (let n = 0; n < 600; n++) npc.update(1 / 60)
  assert(npc.position.distanceTo(target) < 0.15, 'Yuka Arrive')
  // Semakan API sahaja. Jangan mulakan TTS, avatar atau audio.
  for (const key of ['lookAt', 'makeEyeContact']) assert.equal(typeof TalkingHead.prototype[key], 'function')
}

checkTools()
const rows = []
for (const name of models) rows.push(await probe(name))
console.table(rows)
console.log('Lulus:', rows.length, 'GLB,', rows.reduce((s,r) => s+r.clips,0), 'klip,', rows.length*2, 'ujian IK statik, simulasi Yuka dan API pandangan TalkingHead.')
console.log('morphs = maksimum sasaran per primitive. Ralat IK dalam unit model. Belum mengukur gelinciran tapak, wajah atau FPS dalam permainan.')
