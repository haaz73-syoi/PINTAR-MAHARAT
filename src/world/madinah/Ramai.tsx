import { Component, useCallback, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import NPC from './npc.json'
import { Builder, Frame, type Mat } from './kit'
import { basket } from './bakul'
import { useMadinahPbr } from './pbr'
import { playerPosition } from './playerState'
import { input } from './input'
import { LAMP_TINT, shopLamps } from './bahanPasar'
import { openShops, serve } from './layan'
import { lampsAt } from './pasar'
import { ride } from './mounts'
import { useWorldReady } from './ready'
import { live } from './bab1/live'
import { useBab1 } from './bab1/store'
import { calling } from '../../audio/azan'
import { buildCrowd, CAMP, CROWD, FRAMES, madinahCrowd, moveCrowd, PRAYING, ROUND, SCALE, SEATED, STANDING, standInTheWay, type Clip, type CrowdPlan, type ModelId, type Person, type PilgrimModel, type TownModel, type Traveller } from './ramai'
import { useLowQuality } from './worldStore'
import { useGambar } from '../gambar'
import { Sedia } from '../Sedia'

/*
 * Draws the townspeople (ramai.ts): the owner's three men and three women made to the owner's
 * references (tools/blender/npc/warga.py, gaya.py). All people of one character are drawn together: the
 * movements are kept in a small picture (one row a frame), and the graphics card bends each body
 * from it. So a crowd costs a few draws and next to nothing on the processor.
 */

const pilgrim = (m: string): m is PilgrimModel => /^(ihram|solat)-/.test(m)
const MODELS = Object.keys(SCALE).filter((m): m is TownModel => !pilgrim(m))
/** Those who also sit, in the tents. */
const SITTERS = [...new Set(CAMP.flatMap((c) => c.who.filter((q) => q.seat !== 'none').map((q) => q.model)))]
/** Slow movements keep every second frame; the shader glides between them. */
const EVERY: Record<Clip, number> = { Idle: 5, Walk: 1, Talk: 2, Fold: 2, Hoe: 1, Sort: 2, Carry: 2, Rest: 2, Chat: 2, Sip: 2, Tend: 2, Doa: 2, Duduk: 2, Solat: 5 }

/** Metres from the camera: finest shape up to, middle shape up to, not drawn beyond. */
const REACH = { high: [8, 26, 130], low: [0, 13, 80] }
/**
 * A phone draws nobody in the finest shape but the one nearest the camera: without it a face close by has
 * no eyebrows and poor eyes. Chosen within NEAR metres, let go beyond NEAR + 1, and changed only for somebody
 * clearly nearer, so the shape does not flicker between two people.
 */
const NEAR = 6.5
let nearest: Person | null = null
const facing = new THREE.Vector3()
const toward = new THREE.Vector3()
function chooseNearest(camera: THREE.Camera) {
  let best: Person | null = null
  let least = NEAR
  camera.getWorldDirection(facing)
  for (const p of CROWD.people) {
    // Behind the camera (or beside it) nobody sees a face.
    if (toward.subVectors(p.pos, camera.position).dot(facing) < 0) continue
    let d = toward.length()
    if (p === nearest) d -= 1
    if (d < least) {
      least = d
      best = p
    }
  }
  nearest = best
}
/** People out of view this near still throw a shadow into it. */
const SHADOW_NEAR = 14

const url = (m: ModelId) => `/models/npc/${m}.glb`
/** The same character seated: another shape and other movements, the colours borrowed from the first file. */
const seatUrl = (m: ModelId) => `/models/npc/${m}-duduk.glb`
const maskUrl = (m: ModelId) => `/models/npc/${m}-topeng.webp`

/* ------------------------------------------------------------------ movements */

interface Moves {
  /** One row a frame, three texels a bone. */
  texture: THREE.DataTexture
  data: Float32Array
  width: number
  start: Record<Clip, number>
  /** Where each hand holds things, in the model at rest. */
  grip: { L: THREE.Vector3; R: THREE.Vector3 }
  joints: { L: number; R: number }
}

function record(scene: THREE.Object3D, clips: THREE.AnimationClip[], which: readonly Clip[]): Moves {
  let skinned: THREE.SkinnedMesh | undefined
  scene.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.name === 'L0') skinned = o as THREE.SkinnedMesh
  })
  const { skeleton } = skinned!
  const n = skeleton.bones.length
  const width = n * 3
  const start = {} as Record<Clip, number>
  let rows = 0
  for (const c of which) {
    start[c] = rows
    rows += FRAMES[c] / EVERY[c]
  }
  const data = new Float32Array(width * rows * 4)
  scene.updateMatrixWorld(true)
  const joint = (name: string) => skeleton.bones.findIndex((b) => b.name === THREE.PropertyBinding.sanitizeNodeName(name))
  const joints = { L: joint('finger.L'), R: joint('finger.R') }
  // At rest a bone stands where the inverse of its bind matrix says.
  const at = (j: number) => new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[j].clone().invert())
  const grip = { L: at(joints.L), R: at(joints.R) }
  const mixer = new THREE.AnimationMixer(scene)
  const m = new THREE.Matrix4()
  for (const c of which) {
    const clip = clips.find((a) => a.name.startsWith(c))!
    const action = mixer.clipAction(clip)
    action.reset().play()
    for (let k = 0; k < FRAMES[c] / EVERY[c]; k++) {
      action.time = (k * EVERY[c]) / 30
      mixer.update(0)
      scene.updateMatrixWorld(true)
      const row = (start[c] + k) * width * 4
      skeleton.bones.forEach((b, j) => {
        const e = m.multiplyMatrices(b.matrixWorld, skeleton.boneInverses[j]).elements
        for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) data[row + (j * 3 + r) * 4 + q] = e[q * 4 + r]
      })
    }
    action.stop()
  }
  mixer.uncacheRoot(scene)
  const texture = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.FloatType)
  texture.needsUpdate = true
  return { texture, data, width, start, grip, joints }
}

/** Two rows of the picture and how far from the first to the second. */
function rowsOf(p: Person, start: Moves['start'], out: number[]) {
  const row = (c: Clip, f: number) => {
    const n = FRAMES[c] / EVERY[c]
    return start[c] + (Math.floor(f / EVERY[c]) % n)
  }
  if (p.mix < 1) {
    const k = p.mix * p.mix * (3 - 2 * p.mix)
    out[0] = row(p.was, p.wasFrame)
    out[1] = row(p.clip, p.frame)
    out[2] = k
  } else {
    out[0] = row(p.clip, p.frame)
    out[1] = row(p.clip, p.frame + EVERY[p.clip])
    out[2] = (p.frame / EVERY[p.clip]) % 1
  }
}

/* ------------------------------------------------------------------ material */

const BEND = /* glsl */ `
uniform highp sampler2D moves;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec3 pose;
attribute vec2 toneSkin;
attribute float _barang;
mat4 bend;
void addBone(float joint, float w) {
  if (w < 0.004) return;
  int b = int(joint + 0.5) * 3;
  ivec2 r = ivec2(int(pose.x + 0.5), int(pose.y + 0.5));
  vec4 a0 = mix(texelFetch(moves, ivec2(b, r.x), 0), texelFetch(moves, ivec2(b, r.y), 0), pose.z);
  vec4 a1 = mix(texelFetch(moves, ivec2(b + 1, r.x), 0), texelFetch(moves, ivec2(b + 1, r.y), 0), pose.z);
  vec4 a2 = mix(texelFetch(moves, ivec2(b + 2, r.x), 0), texelFetch(moves, ivec2(b + 2, r.y), 0), pose.z);
  bend += w * mat4(a0.x, a1.x, a2.x, 0., a0.y, a1.y, a2.y, 0., a0.z, a1.z, a2.z, 0., a0.w, a1.w, a2.w, 1.);
}
void bendBody() {
  bend = mat4(0.);
  addBone(skinIndex.x, skinWeight.x);
  addBone(skinIndex.y, skinWeight.y);
  addBone(skinIndex.z, skinWeight.z);
  addBone(skinIndex.w, skinWeight.w);
  bend /= max(bend[3][3], 0.001);
}
`

/** The same light of their own as the traveller has, so a face in the shade is never lost. */
const fill = { value: 0.3 }

/** A phone keeps the pictures at half their size: a quarter of the memory. */
function smaller(t: THREE.Texture | null, size: number) {
  const image = t?.image as ImageBitmap | undefined
  if (!t || !image || image.width <= size) return t
  const c = document.createElement('canvas')
  c.width = c.height = size
  const pen = c.getContext('2d')!
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(image, 0, 0, size, size)
  const n = t.clone()
  n.source = new (t.source.constructor as typeof THREE.Source)(c)
  n.needsUpdate = true
  return n
}

/** `light`: how light the robe, the second cloth and the skin are in the owner's picture, so another colour keeps the folds. */
function materials(source: THREE.MeshStandardMaterial, mask: THREE.Texture, moves: Moves, light: number[], small: boolean) {
  const body = source.clone()
  body.name = 'Warga'
  body.vertexColors = false
  if (small) {
    body.map = smaller(body.map, 1024)
    body.normalMap = smaller(body.normalMap, 512)
  }
  if (body.map) body.map.anisotropy = 4
  body.onBeforeCompile = (s) => {
    s.uniforms.moves = { value: moves.texture }
    s.uniforms.mask = { value: mask }
    s.uniforms.light = { value: new THREE.Vector3(...light) }
    s.uniforms.fill = fill
    s.uniforms.uPelita = shopLamps
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${BEND}attribute vec4 toneRobe;\nattribute vec4 toneCloth;\nattribute vec3 lamps;\nvarying float vLamps;\nvarying vec4 vRobe;\nvarying vec4 vCloth;\nvarying float vSkin;`)
      .replace('#include <beginnormal_vertex>', 'bendBody();\nvec3 objectNormal = mat3(bend) * normal;\nvRobe = toneRobe;\nvCloth = toneCloth;\nvSkin = toneSkin.x;\nvLamps = max(0., 0.3 * length(lamps) + 0.7 * dot(normalize(mat3(instanceMatrix) * objectNormal), lamps));')
      .replace('#include <begin_vertex>', 'vec3 transformed = (bend * vec4(position, 1.)).xyz * step(_barang * toneSkin.y, 0.5);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D mask;\nuniform vec3 light;\nuniform float fill;\nuniform float uPelita;\nvarying float vLamps;\nvarying vec4 vRobe;\nvarying vec4 vCloth;\nvarying float vSkin;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 part = texture2D(mask, vMapUv).rgb;
        float lit = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = mix(diffuseColor.rgb, vRobe.rgb * min(lit / light.x, 1.6), part.r * vRobe.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, vCloth.rgb * min(lit / light.y, 1.6), part.g * vCloth.a);
        diffuseColor.rgb *= mix(1., vSkin, part.b);`,
      )
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * (fill + ${LAMP_TINT} * (vLamps * uPelita));`)
  }
  body.customProgramCacheKey = () => 'warga'
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide })
  depth.onBeforeCompile = (s) => {
    s.uniforms.moves = { value: moves.texture }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${BEND}`)
      .replace('#include <begin_vertex>', 'bendBody();\nvec3 transformed = (bend * vec4(position, 1.)).xyz * step(_barang * toneSkin.y, 0.5);')
  }
  depth.customProgramCacheKey = () => 'warga-bayang'
  return { body, depth }
}

/* ------------------------------------------------------------------ one character, many people */

const INSTANCED: [string, number][] = [['pose', 3], ['toneRobe', 4], ['toneCloth', 4], ['toneSkin', 2], ['lamps', 3]]
const colour = new THREE.Color()

interface Shape {
  scene: THREE.Object3D
  animations: THREE.AnimationClip[]
}

class Cast {
  group = new THREE.Group()
  meshes: THREE.InstancedMesh[] = []
  people: Person[]
  moves: Moves
  mask: THREE.Texture
  private tones: number[][]
  private pose = [0, 0, 0]
  /** For the middle shape: how many are drawn, and how many throw a shadow. */
  private shown = 0
  private casting = 0

  /** `standing`: the same character on their feet, whose colours the seated ones wear. */
  constructor(model: ModelId, gltf: Shape, mask: THREE.Texture, small: boolean, standing?: Cast) {
    this.mask = mask
    this.people = CROWD.people.filter((p) => p.model === model && !p.seat === !standing)
    this.moves = record(gltf.scene, gltf.animations, standing ? SEATED : pilgrim(model) ? (model.startsWith('solat') ? PRAYING : ROUND) : STANDING)
    const n = this.people.length
    const shapes = ['L0', 'L1', 'L2'].map((l) => gltf.scene.getObjectByName(l) as THREE.SkinnedMesh)
    const source = (standing ? standing.meshes[0] : shapes[0]).material as THREE.MeshStandardMaterial
    const { body, depth } = materials(source, mask, this.moves, NPC[model].terang, small && !standing)
    this.tones = this.people.map((p) => {
      const rgb = (hex?: string) => {
        if (!hex) return [1, 1, 1, 0]
        colour.set(hex)
        return [colour.r, colour.g, colour.b, 0.94]
      }
      return [...rgb(p.tones.robe), ...rgb(p.tones.cloth), p.tones.skin ?? 1]
    })
    shapes.forEach((shape, l) => {
      const g = shape.geometry.clone()
      for (const [name, size] of INSTANCED) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage))
      const mesh = new THREE.InstancedMesh(g, body, n)
      mesh.name = `Warga_${model}${standing ? '_duduk' : ''}_L${l}`
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.count = 0
      // People are sorted out one by one below.
      mesh.frustumCulled = false
      mesh.receiveShadow = true
      mesh.castShadow = l === 1
      mesh.customDepthMaterial = depth
      this.meshes.push(mesh)
      this.group.add(mesh)
    })
    // One shape throws everybody's shadow: those drawn finer, and those just out of view, stand at the end of its list.
    const middle = this.meshes[1]
    middle.onBeforeShadow = () => {
      middle.count = this.casting
    }
    middle.onAfterShadow = () => {
      middle.count = this.shown
    }
  }

  dispose() {
    this.moves.texture.dispose()
    for (const m of this.meshes) {
      m.geometry.dispose()
      m.dispose()
    }
    ;(this.meshes[0].material as THREE.Material).dispose()
    this.meshes[1].customDepthMaterial?.dispose()
  }

  private put(l: number, i: number) {
    const mesh = this.meshes[l]
    const k = mesh.count++
    const p = this.people[i]
    const s = SCALE[p.model] * p.size
    const e = mesh.instanceMatrix.array
    const c = Math.cos(p.heading) * s
    const n = Math.sin(p.heading) * s
    const o = k * 16
    e[o] = c
    e[o + 1] = 0
    e[o + 2] = -n
    e[o + 3] = 0
    e[o + 4] = 0
    e[o + 5] = s
    e[o + 6] = 0
    e[o + 7] = 0
    e[o + 8] = n
    e[o + 9] = 0
    e[o + 10] = c
    e[o + 11] = 0
    e[o + 12] = p.pos.x
    e[o + 13] = p.pos.y
    e[o + 14] = p.pos.z
    e[o + 15] = 1
    const a = mesh.geometry.attributes
    rowsOf(p, this.moves.start, this.pose)
    a.pose.array.set(this.pose, k * 3)
    const t = this.tones[i]
    for (let q = 0; q < 4; q++) {
      a.toneRobe.array[k * 4 + q] = t[q]
      a.toneCloth.array[k * 4 + q] = t[4 + q]
    }
    a.toneSkin.array[k * 2] = t[8]
    a.toneSkin.array[k * 2 + 1] = p.bare ? 1 : 0
    if (shopLamps.value) lampsAt(p.pos.x, p.pos.y + 1.35, p.pos.z, a.lamps.array as Float32Array, k * 3)
  }

  update(camera: THREE.Camera, view: THREE.Frustum, reach: number[], shadows: boolean) {
    for (const m of this.meshes) m.count = 0
    const extra: number[] = []
    this.people.forEach((p, i) => {
      const d = camera.position.distanceTo(p.pos)
      if (d > reach[2]) return
      sphere.center.set(p.pos.x, p.pos.y + 0.95, p.pos.z)
      if (!view.intersectsSphere(sphere)) {
        if (shadows && d < SHADOW_NEAR) extra.push(i)
        return
      }
      const l = d < reach[0] || p === nearest ? 0 : d < reach[1] ? 1 : 2
      this.put(l, i)
      if (shadows && l !== 1 && d < 45) extra.push(i)
    })
    this.shown = this.meshes[1].count
    for (const i of extra) this.put(1, i)
    this.casting = this.meshes[1].count
    this.meshes.forEach((m, l) => {
      if (m.count) {
        m.instanceMatrix.needsUpdate = true
        for (const [name] of INSTANCED) m.geometry.attributes[name].needsUpdate = true
      }
      m.visible = m.count > 0
      if (l === 1) m.count = this.shown
    })
  }

  /** Where a hand is now, in the world. */
  hand(p: Person, side: 'L' | 'R', out: THREE.Vector3) {
    rowsOf(p, this.moves.start, this.pose)
    const { data, width, joints, grip } = this.moves
    const g = grip[side]
    const v = [0, 0, 0]
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < 2; k++) {
        const o = (this.pose[k] * width + joints[side] * 3 + r) * 4
        v[r] += (k ? this.pose[2] : 1 - this.pose[2]) * (data[o] * g.x + data[o + 1] * g.y + data[o + 2] * g.z + data[o + 3])
      }
    }
    return out.set(v[0], v[1], v[2]).multiplyScalar(SCALE[p.model] * p.size).applyAxisAngle(UP, p.heading).add(p.pos)
  }
}

const UP = new THREE.Vector3(0, 1, 0)
const sphere = new THREE.Sphere(new THREE.Vector3(), 1.25)
const frustum = new THREE.Frustum()
const matrix = new THREE.Matrix4()

/* ------------------------------------------------------------------ what they hold */

/** A hoe along +y: the shaft from the upper hand down, the blade at the far end. */
function hoe(b: Builder) {
  b.setTint(0.95)
  b.cylinder('wood', 0.019, 0.023, 1.5, 9, (g) => g.translate(0, 0.55, 0))
  b.setTint(0.5)
  b.box('wood', 0.07, 0.09, 0.08, 0, 1.22, 0)
  b.box('brass', 0.19, 0.012, 0.25, 0, 1.28, 0.13)
}

/** A small coffee cup without a handle, filled. */
function finjan(b: Builder) {
  b.setTint(0.92)
  b.cylinder('porcelain', 0.027, 0.017, 0.052, 16, (g) => g.translate(0, 0.004, 0))
  b.setTint(0.16)
  b.cylinder('clay', 0.0235, 0.0235, 0.002, 16, (g) => g.translate(0, 0.0295, 0))
}

/** A stick for the embers along +y, burnt at the far end. */
function poker(b: Builder) {
  b.setTint(0.85)
  b.cylinder('wood', 0.009, 0.013, 0.62, 7, (g) => g.translate(0, 0.2, 0))
  b.setTint(0.14)
  b.cylinder('wood', 0.007, 0.009, 0.16, 7, (g) => g.translate(0, 0.59, 0))
}

interface Thing {
  cast: Cast
  p: Person
  group: THREE.Group
}
const [handL, handR, shaft, back, across] = Array.from({ length: 5 }, () => new THREE.Vector3())

/** Put a thing into the hands that hold it. */
function hold({ cast, p, group }: Thing, camera: THREE.Camera) {
  const small = p.holds === 'cup' || p.holds === 'poker'
  // A cup is put down while its owner speaks.
  group.visible = camera.position.distanceTo(p.pos) < (small ? 22 : 60) && (p.holds !== 'cup' || (p.clip === 'Sip' && p.mix > 0.6))
  if (!group.visible) return
  if (small) {
    cast.hand(p, 'R', handR)
    group.position.copy(handR)
    if (p.holds === 'cup') return
    // Into the fire in front of them.
    shaft.set(p.pos.x + Math.sin(p.heading) * 1.25, p.pos.y + 0.16, p.pos.z + Math.cos(p.heading) * 1.25).sub(handR).normalize()
    group.quaternion.setFromUnitVectors(UP, shaft)
    return
  }
  cast.hand(p, 'L', handL)
  cast.hand(p, 'R', handR)
  if (p.holds === 'hoe') {
    // From the hand nearer the body through the other one.
    const near = Math.hypot(handL.x - p.pos.x, handL.z - p.pos.z) < Math.hypot(handR.x - p.pos.x, handR.z - p.pos.z)
    const [a, b] = near ? [handL, handR] : [handR, handL]
    shaft.subVectors(b, a).normalize()
    group.position.copy(a)
    // The blade turned back towards the one who holds it.
    back.set(-Math.sin(p.heading), 0, -Math.cos(p.heading))
    back.addScaledVector(shaft, -back.dot(shaft)).normalize()
    matrix.makeBasis(across.crossVectors(shaft, back), shaft, back)
    group.quaternion.setFromRotationMatrix(matrix)
  } else {
    group.position.addVectors(handL, handR).multiplyScalar(0.5)
    group.position.y -= 0.2
    group.position.x += Math.sin(p.heading) * 0.06
    group.position.z += Math.cos(p.heading) * 0.06
    group.rotation.y = p.heading
  }
}

function Held({ casts }: { casts: Cast[] }) {
  const pbr = useMadinahPbr()
  const things = useMemo<Thing[]>(
    () =>
      casts.flatMap((cast) =>
        cast.people
          .filter((p) => p.holds)
          .map((p) => {
            const b = new Builder()
            if (p.holds === 'hoe') hoe(b)
            else if (p.holds === 'cup') finjan(b)
            else if (p.holds === 'poker') poker(b)
            else basket(b, 0, 0, 0.8)
            const group = new THREE.Group()
            for (const [mat, g] of b.merged() as Map<Mat, THREE.BufferGeometry>) {
              const mesh = new THREE.Mesh(g, pbr[mat])
              mesh.castShadow = p.holds !== 'cup' && p.holds !== 'poker'
              mesh.receiveShadow = true
              group.add(mesh)
            }
            return { cast, p, group }
          }),
      ),
    [casts, pbr],
  )
  useFrame(({ camera }) => things.forEach((t) => hold(t, camera)))
  return (
    <>
      {things.map(({ p, group }, i) => (
        <primitive key={`${p.model}${i}`} object={group} />
      ))}
    </>
  )
}

/** Logs with a folded blanket, for those who sit outside by the fire. */
function Logs({ casts }: { casts: Cast[] }) {
  const pbr = useMadinahPbr()
  const parts = useMemo(() => {
    const b = new Builder()
    for (const p of casts.flatMap((c) => c.people)) {
      if (p.seat !== 'log') continue
      const f = new Frame(p.pos.x, p.pos.z, p.heading, p.pos.y)
      b.setTint(0.8)
      b.cylinder('bark', 0.25, 0.27, 0.35, 16, (g) => g.translate(0, 0.175, -0.04), f)
      b.setTint(0.62)
      b.cylinder('fabric', 0.26, 0.27, 0.05, 16, (g) => g.translate(0, 0.372, -0.04), f)
    }
    return [...(b.merged() as Map<Mat, THREE.BufferGeometry>)]
  }, [casts])
  return (
    <>
      {parts.map(([mat, g]) => (
        <mesh key={mat} geometry={g} material={pbr[mat]} castShadow receiveShadow />
      ))}
    </>
  )
}

/* ------------------------------------------------------------------ the crowd */

const traveller: Traveller = { x: 0, z: 0, vx: 0, vz: 0, room: 0.95 }
/** Where the traveller is now and how fast they go. */
function follow(dt: number) {
  const t = traveller
  const vx = (playerPosition.x - t.x) / Math.max(dt, 1e-3)
  const vz = (playerPosition.z - t.z) / Math.max(dt, 1e-3)
  // (Not the "speed" of being put somewhere else.)
  const real = Math.hypot(vx, vz) < 20
  t.vx = real ? vx : 0
  t.vz = real ? vz : 0
  t.x = playerPosition.x
  t.z = playerPosition.z
  t.room = ride.phase === 'riding' ? 3 : 0.95
  return t
}

/** The people in the tents. They come a moment after the others, and the town does without them if their files are missing. */
function Seated({ standing, low }: { standing: Cast[]; low: boolean }) {
  const gltfs = useGLTF(SITTERS.map(seatUrl))
  const casts = useMemo(
    () =>
      SITTERS.map((m, i) => {
        const on = standing[MODELS.indexOf(m as TownModel)]
        return new Cast(m, gltfs[i], on.mask, false, on)
      }),
    [gltfs, standing],
  )
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiDuduk?: object }).__rawiDuduk = casts
    return () => casts.forEach((c) => c.dispose())
  }, [casts])
  useFrame(({ camera }) => casts.forEach((c) => c.update(camera, frustum, low ? REACH.low : REACH.high, !low)))
  return (
    <Sedia>
      {casts.map((c) => (
        <primitive key={c.meshes[0].name} object={c.group} />
      ))}
      <Held casts={casts} />
      <Logs casts={casts} />
    </Sedia>
  )
}

/** Those about the Kaabah: fetched in Makkah only, after the townspeople, and let go on leaving. */
function Pilgrims({ low }: { low: boolean }) {
  const [models] = useState(() => (Object.keys(SCALE) as ModelId[]).filter((m): m is PilgrimModel => pilgrim(m) && CROWD.people.some((p) => p.model === m)))
  const gltfs = useGLTF(models.map(url))
  const masks = useGambar(models.map(maskUrl))
  const [small] = useState(low)
  const casts = useMemo(
    () =>
      models.map((m, i) => {
        const mask = masks[i].clone()
        mask.flipY = false
        mask.needsUpdate = true
        return new Cast(m, gltfs[i], mask, small)
      }),
    [models, gltfs, masks, small],
  )
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiJemaah?: object }).__rawiJemaah = casts
    return () => {
      casts.forEach((c) => c.dispose())
      models.forEach((m) => {
        useGLTF.clear(url(m))
        useGambar.clear(maskUrl(m))
      })
    }
  }, [casts, models])
  useFrame(({ camera }) => casts.forEach((c) => c.update(camera, frustum, low ? REACH.low : REACH.high, !low)))
  return (
    <Sedia>
      {casts.map((c) => (
        <primitive key={c.meshes[0].name} object={c.group} />
      ))}
    </Sedia>
  )
}

function Crowd({ onShown, fill: lit, plan }: { onShown: () => void; fill: number; plan: () => CrowdPlan }) {
  const low = useLowQuality()
  const gltfs = useGLTF(MODELS.map(url))
  const masks = useGambar(MODELS.map(maskUrl))
  const get = useThree((s) => s.get)
  const [small] = useState(low)
  const casts = useMemo(() => {
    buildCrowd(plan())
    openShops(CROWD.people)
    return MODELS.map((m, i) => {
      const mask = masks[i].clone()
      mask.flipY = false
      mask.needsUpdate = true
      return new Cast(m, gltfs[i], mask, small)
    })
  }, [gltfs, masks, small, plan])
  const arrive = useCallback(() => {
    standInTheWay(true)
    onShown()
  }, [onShown])
  useEffect(() => {
    if (import.meta.env.VITE_USE_EMULATORS === '1') (window as unknown as { __rawiRamai?: object }).__rawiRamai = { CROWD, casts, get }
    return () => {
      standInTheWay(false)
      casts.forEach((c) => c.dispose())
    }
  }, [casts, get])
  useFrame(({ camera }, raw) => {
    const dt = Math.min(raw, 0.1)
    fill.value = lit
    const t = follow(raw)
    // Bab 1: whom one speaks with, and who has just made a sale.
    const { panel, target } = useBab1.getState()
    const speaking = panel === 'talk' ? target : null
    serve(dt, t, { hush: calling() || (input.paused && !speaking), with: speaking, sold: live.soldBy })
    live.soldBy = null
    moveCrowd(dt, t)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    if (low) chooseNearest(camera)
    else nearest = null
    for (const c of casts) c.update(camera, frustum, low ? REACH.low : REACH.high, !low)
  })
  return (
    <group name="orang-ramai">
      <Sedia onReady={arrive}>
        {casts.map((c) => (
          <primitive key={c.meshes[0].name} object={c.group} />
        ))}
        <Held casts={casts} />
      </Sedia>
      <Quiet onFail={() => undefined}>
        <Suspense fallback={null}>
          <Seated standing={casts} low={low} />
        </Suspense>
      </Quiet>
      {CROWD.lead && (
        <Quiet onFail={() => undefined}>
          <Suspense fallback={null}>
            <Pilgrims low={low} />
          </Suspense>
        </Quiet>
      )}
    </group>
  )
}

/** Without the crowd's files the town still works, only emptier. */
class Quiet extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.warn('Orang ramai tidak dapat dimuat', e)
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/** Fetched only once the loading screen has gone (it stays up while anything is being fetched), so nobody waits longer. */
export function Ramai({ fill, plan = madinahCrowd }: { fill: number; plan?: () => CrowdPlan }) {
  const opened = useWorldReady((s) => s.opened)
  const [handlers] = useState(() => ({
    shown: () => useWorldReady.getState().setPeople('shown'),
    fail: () => useWorldReady.getState().setPeople('failed'),
  }))
  if (!opened) return null
  return (
    <Quiet onFail={handlers.fail}>
      <Suspense fallback={null}>
        <Crowd onShown={handlers.shown} fill={fill} plan={plan} />
      </Suspense>
    </Quiet>
  )
}
