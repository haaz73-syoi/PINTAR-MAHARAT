import * as THREE from 'three'

/**
 * Bare feet or socks for a character whose model wears its sandals (tools/blender/watak/kaki_ayam.py).
 * The body file is left as it is: while the shoes are off, the shoe triangles below `cut` are left out
 * and the separate feet, moved by the same bones, are shown instead.
 */
export function addBareFeet(model: THREE.Object3D, feet: THREE.Object3D, cut: number) {
  model.updateMatrixWorld(true)
  const swaps: { mesh: THREE.SkinnedMesh; worn: THREE.BufferGeometry; off: THREE.BufferGeometry }[] = []
  const bones = new Map<string, THREE.Bone>()
  let body: THREE.SkinnedMesh | null = null
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone)
    const mesh = o as THREE.SkinnedMesh
    if (!mesh.isSkinnedMesh || !mesh.geometry.index) return
    if (!Array.isArray(mesh.material) && mesh.material.name === 'Seluar') return
    body ??= mesh
    const worn = mesh.geometry
    const count = worn.getAttribute('position').count
    const low = new Uint8Array(count)
    const v = new THREE.Vector3()
    // Asiah's hem hangs below the ankle. Only remove vertices driven mainly by the lower leg.
    const leg = mesh.skeleton.bones.map((b) => /^(foot|shin)\.?[LR]$/.test(b.name))
    const joints = worn.getAttribute('skinIndex')
    const weights = worn.getAttribute('skinWeight')
    for (let i = 0; i < count; i++) {
      if (mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y >= cut) continue
      let influence = 0
      for (let j = 0; j < 4; j++) {
        if (leg[joints.getComponent(i, j)]) influence += weights.getComponent(i, j)
      }
      if (influence > 0.5) low[i] = 1
    }
    const index = worn.index!
    const keep: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
      if (!(low[a] && low[b] && low[c])) keep.push(a, b, c)
    }
    if (keep.length === index.count) return
    const off = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(worn.attributes)) off.setAttribute(name, a)
    off.setIndex(keep)
    off.boundingBox = worn.boundingBox
    off.boundingSphere = worn.boundingSphere
    swaps.push({ mesh, worn, off })
  })

  const shown: THREE.SkinnedMesh[] = []
  const parent = (body as THREE.SkinnedMesh | null)?.parent ?? model
  feet.traverse((o) => {
    const src = o as THREE.SkinnedMesh
    if (!src.isSkinnedMesh) return
    const own = src.skeleton.bones.map((b) => bones.get(b.name))
    if (own.some((b) => !b)) return
    const mesh = new THREE.SkinnedMesh(src.geometry, src.material)
    mesh.name = 'kaki'
    parent.add(mesh)
    mesh.bind(new THREE.Skeleton(own as THREE.Bone[], src.skeleton.boneInverses), src.bindMatrix)
    mesh.frustumCulled = false
    mesh.visible = false
    shown.push(mesh)
  })

  let off = false
  return (next: boolean) => {
    if (next === off || !shown.length) return
    off = next
    for (const s of swaps) s.mesh.geometry = off ? s.off : s.worn
    for (const m of shown) m.visible = off
  }
}
