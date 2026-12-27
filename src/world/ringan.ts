import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Mat } from './madinah/kit'

/*
 * Drawing the same picture with less work. A phone feels every separate drawing: each costs time in the
 * browser before the graphics card sees a single triangle. So pieces that never move and wear the same
 * material are joined into one, blocks of houses far off are drawn in one go, and parts that stand still
 * are not worked out again in every frame.
 */

/** One attribute of several pieces, laid end to end in the space of `m` (null: as it is). */
function lay(out: Float32Array, at: number, g: THREE.BufferGeometry, name: 'position' | 'normal' | 'uv', m: THREE.Matrix4 | THREE.Matrix3 | null) {
  const a = g.getAttribute(name)
  if (!a) return
  const v = new THREE.Vector3()
  const size = name === 'uv' ? 2 : 3
  for (let i = 0; i < a.count; i++) {
    if (size === 2) {
      out[(at + i) * 2] = a.getX(i)
      out[(at + i) * 2 + 1] = a.getY(i)
      continue
    }
    // Models come packed in small whole numbers; reading them this way gives the true values.
    v.set(a.getX(i), a.getY(i), a.getZ(i))
    if (m instanceof THREE.Matrix4) v.applyMatrix4(m)
    else if (m) v.applyMatrix3(m).normalize()
    v.toArray(out, (at + i) * 3)
  }
}

/**
 * Joins the still pieces under `root` that share a material (and throw a shadow alike) into one mesh each.
 * Pieces for which `keep` is true stay as they are, with everything below them: doors that swing, plates
 * that change. Returns `root`; the loaded originals are not touched.
 */
export function gabung(root: THREE.Object3D, keep: (o: THREE.Object3D) => boolean = () => false) {
  root.updateMatrixWorld(true)
  const back = root.matrixWorld.clone().invert()
  const kinds = new Map<string, { material: THREE.Material; pieces: THREE.Mesh[] }>()
  const walk = (o: THREE.Object3D) => {
    if (o !== root && keep(o)) return
    const mesh = o as THREE.Mesh
    if (mesh.isMesh && o !== root && !(mesh as THREE.SkinnedMesh).isSkinnedMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material) && mesh.children.length === 0 && mesh.visible) {
      const key = `${mesh.material.uuid} ${mesh.castShadow} ${mesh.receiveShadow}`
      const kind = kinds.get(key) ?? { material: mesh.material, pieces: [] }
      kind.pieces.push(mesh)
      kinds.set(key, kind)
    }
    o.children.forEach(walk)
  }
  walk(root)
  for (const { material, pieces } of kinds.values()) {
    if (pieces.length < 2) continue
    const count = pieces.reduce((n, p) => n + p.geometry.getAttribute('position').count, 0)
    const corners = pieces.reduce((n, p) => n + (p.geometry.index?.count ?? p.geometry.getAttribute('position').count), 0)
    const position = new Float32Array(count * 3)
    const normal = new Float32Array(count * 3)
    const uv = pieces.some((p) => p.geometry.getAttribute('uv')) ? new Float32Array(count * 2) : null
    const index = count > 65535 ? new Uint32Array(corners) : new Uint16Array(corners)
    let v = 0
    let c = 0
    for (const p of pieces) {
      const g = p.geometry
      const m = new THREE.Matrix4().multiplyMatrices(back, p.matrixWorld)
      lay(position, v, g, 'position', m)
      lay(normal, v, g, 'normal', new THREE.Matrix3().getNormalMatrix(m))
      if (uv) lay(uv, v, g, 'uv', null)
      const n = g.getAttribute('position').count
      const from = g.index
      const total = from?.count ?? n
      // A mirrored piece shows its other side: its corners run the other way round.
      const mirrored = m.determinant() < 0
      for (let i = 0; i < total; i++) {
        const k = mirrored ? i - (i % 3) + [0, 2, 1][i % 3] : i
        index[c++] = v + (from ? from.getX(k) : k)
      }
      v += n
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setIndex(new THREE.BufferAttribute(index, 1))
    g.computeBoundingSphere()
    const whole = new THREE.Mesh(g, material)
    whole.name = `${pieces[0].name}+${pieces.length - 1}`
    whole.castShadow = pieces[0].castShadow
    whole.receiveShadow = pieces[0].receiveShadow
    for (const p of pieces) p.removeFromParent()
    root.add(whole)
  }
  return root
}

/**
 * For a part in which nothing moves: its places are worked out for the first few frames, and again only if
 * the whole of it is moved. Three would otherwise go through every piece of it in every frame, seen or not.
 * (Pieces may still be shown and hidden.) `cair` lets it be worked out once more: a door in it has moved.
 */
export function beku(group: THREE.Object3D | null) {
  if (!group) return
  let fresh = 3
  const at = new THREE.Matrix4()
  const now = new THREE.Matrix4()
  group.updateMatrixWorld = function (force?: boolean) {
    if (this.matrixAutoUpdate) this.updateMatrix()
    now.copy(this.matrix)
    if (this.parent) now.premultiply(this.parent.matrixWorld)
    if (!fresh && now.equals(at)) return
    if (fresh) fresh--
    at.copy(now)
    THREE.Object3D.prototype.updateMatrixWorld.call(this, force ?? true)
  }
  return {
    cair: () => {
      fresh = Math.max(fresh, 1)
    },
  }
}
/** The same as the `ref` of a group in which nothing ever moves. */
export const stillRef = (group: THREE.Object3D | null) => {
  beku(group)
}

/** The ground cut into `n` by `n` tiles with as many triangles each way, on the same points: those out of view are skipped. */
export function petak(whole: THREE.BufferGeometry, n: number) {
  const p = whole.getAttribute('position')
  const from = whole.index!
  const side = (axis: 'getX' | 'getZ') => {
    // Cut where the triangles are, not in equal metres: the grid is fine in the town and wide outside it.
    const all = Float32Array.from({ length: p.count }, (_, i) => p[axis](i)).sort()
    return Array.from({ length: n - 1 }, (_, k) => all[Math.floor(((k + 1) * p.count) / n)])
  }
  const [cutX, cutZ] = [side('getX'), side('getZ')]
  const place = (cuts: number[], v: number) => cuts.reduce((a, c) => a + (v >= c ? 1 : 0), 0)
  const tiles = Array.from({ length: n * n }, () => [] as number[])
  for (let i = 0; i < from.count; i += 3) {
    const t = [from.getX(i), from.getX(i + 1), from.getX(i + 2)]
    const mid = (axis: 'getX' | 'getZ') => t.reduce((a, v) => a + p[axis](v), 0) / 3
    tiles[place(cutX, mid('getX')) * n + place(cutZ, mid('getZ'))].push(...t)
  }
  return tiles.flatMap((list) => {
    if (!list.length) return []
    const g = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(whole.attributes)) g.setAttribute(name, a)
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1))
    // Its own size, not that of all the points it shares.
    const box = new THREE.Box3()
    const v = new THREE.Vector3()
    for (const i of list) box.expandByPoint(v.fromBufferAttribute(p, i))
    g.boundingBox = box
    g.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
    return [g]
  })
}

/* ---------- blocks of houses ---------- */

/** What each photographed material comes to when seen from too far off to tell its grain (linear colour). */
const RATA: Partial<Record<Mat, [number, number, number]>> = {
  clay: [0.549, 0.375, 0.199],
  plaster: [0.672, 0.528, 0.36],
  sandstone: [0.788, 0.554, 0.289],
  beige: [0.815, 0.645, 0.42],
  planks: [0.231, 0.127, 0.065],
  wood: [0.27, 0.169, 0.095],
  bark: [0.304, 0.209, 0.127],
  thatch: [0.4, 0.271, 0.125],
  fabric: [0.304, 0.107, 0.067],
  cloth: [1, 1, 1],
  dark: [0.0116, 0.0065, 0.004],
}
const KINDS = Object.keys(RATA) as Mat[]

let far: THREE.MeshStandardMaterial | undefined
/** One plain material for a whole block: every point knows which matter it is, and wears its mean colour. */
function farMaterial() {
  if (far) return far
  far = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, vertexColors: true, side: THREE.DoubleSide })
  far.onBeforeCompile = (sh) => {
    sh.uniforms.uRata = { value: KINDS.map((k) => new THREE.Vector3(...RATA[k]!)) }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float jenis;\nuniform vec3 uRata[${KINDS.length}];`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= uRata[int(jenis + 0.5)];')
  }
  far.customProgramCacheKey = () => 'blok-jauh'
  return far
}

export interface Blok {
  geometry: THREE.BufferGeometry
  near: THREE.Material[]
  far: THREE.Material
}

/** The parts of a block joined into one geometry: near, each run of it in its own material; far, all of it at once. */
export function blok(parts: [Mat, THREE.BufferGeometry][], materials: Record<string, THREE.Material>): Blok | null {
  const known = parts.filter(([mat]) => RATA[mat])
  if (!known.length) return null
  const geometry = mergeGeometries(known.map(([, g]) => g), true)
  if (!geometry) return null
  const kind = new Uint8Array(geometry.getAttribute('position').count * 4)
  let at = 0
  for (const [mat, g] of known) {
    const n = g.getAttribute('position').count
    for (let i = 0; i < n; i++) kind[(at + i) * 4] = KINDS.indexOf(mat)
    at += n
  }
  // (Kept on four bytes a point, the size graphics cards read fastest.)
  geometry.setAttribute('jenis', new THREE.BufferAttribute(kind, 4))
  geometry.computeBoundingSphere()
  return { geometry, near: known.map(([mat]) => materials[mat]), far: farMaterial() }
}

/** Whether a block may be drawn as seen from far, with some give so that it does not flicker at the edge. */
export const jauhkah = (away: number, limit: number, was: boolean) => away > (was ? limit - 8 : limit)
