import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { beku, blok, gabung, jauhkah, petak } from '../src/world/ringan'

/** The corners of every triangle under `root`, in the world, rounded to a tenth of a millimetre and sorted. */
function triangles(root: THREE.Object3D) {
  root.updateMatrixWorld(true)
  const out: string[] = []
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const p = mesh.geometry.getAttribute('position')
    const at = mesh.geometry.index
    const corner = (i: number) =>
      new THREE.Vector3()
        .fromBufferAttribute(p, at ? at.getX(i) : i)
        .applyMatrix4(mesh.matrixWorld)
        .toArray()
        .map((v) => (Math.round(v * 1e4) / 1e4 + 0).toFixed(4))
        .join()
    for (let i = 0; i < (at?.count ?? p.count); i += 3) {
      const t = [corner(i), corner(i + 1), corner(i + 2)]
      // The same triangle whichever corner it starts from, but not the other way round.
      const first = t.indexOf([...t].sort()[0])
      out.push([...t.slice(first), ...t.slice(0, first)].join(' '))
    }
  })
  return out.sort()
}

const [red, blue] = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial()]
function town() {
  const root = new THREE.Group()
  root.position.set(5, 0, -3)
  root.rotation.y = 0.7
  const add = (parent: THREE.Object3D, material: THREE.Material, x: number, name = '') => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.5), material)
    m.position.x = x
    m.name = name
    parent.add(m)
    return m
  }
  add(root, red, 0)
  add(root, red, 2).scale.set(1.5, 1, 2)
  add(root, blue, 4)
  const inner = new THREE.Group()
  inner.rotation.z = 0.3
  root.add(inner)
  add(inner, red, 6)
  const hinge = new THREE.Group()
  hinge.name = 'Engsel'
  root.add(hinge)
  add(hinge, red, 8, 'daun')
  return root
}

describe('gabung', () => {
  it('draws the same triangles with fewer meshes', () => {
    const before = triangles(town())
    const root = gabung(town())
    expect(triangles(root)).toEqual(before)
    let meshes = 0
    root.traverse((o) => void ((o as THREE.Mesh).isMesh && meshes++))
    expect(meshes).toBe(2)
  })
  it('leaves what swings alone', () => {
    const before = triangles(town())
    const root = gabung(town(), (o) => o.name === 'Engsel')
    expect(root.getObjectByName('daun')?.parent?.name).toBe('Engsel')
    expect(triangles(root)).toEqual(before)
  })
  it('keeps a mirrored piece facing outwards', () => {
    const root = new THREE.Group()
    const box = new THREE.BoxGeometry()
    const mirrored = new THREE.Mesh(box, red)
    mirrored.scale.x = -1
    root.add(new THREE.Mesh(box, red), mirrored)
    gabung(root)
    const g = (root.children[0] as THREE.Mesh).geometry
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
    const v = (i: number) => new THREE.Vector3().fromBufferAttribute(p, g.index!.getX(i))
    for (let i = 0; i < g.index!.count; i += 3) {
      const across = v(i + 1).sub(v(i)).cross(v(i + 2).sub(v(i)))
      expect(across.dot(new THREE.Vector3().fromBufferAttribute(n, g.index!.getX(i)))).toBeGreaterThan(0)
    }
  })
})

describe('petak', () => {
  it('cuts the ground without losing or moving anything', () => {
    const ground = new THREE.PlaneGeometry(100, 60, 30, 20).rotateX(-Math.PI / 2)
    const tiles = petak(ground, 4)
    expect(tiles.length).toBe(16)
    const root = new THREE.Group()
    tiles.forEach((g) => root.add(new THREE.Mesh(g, red)))
    expect(triangles(root)).toEqual(triangles(new THREE.Mesh(ground, red)))
    for (const g of tiles) {
      expect(g.getAttribute('position')).toBe(ground.getAttribute('position'))
      expect(g.boundingSphere!.radius).toBeLessThan(25)
    }
  })
})

describe('blok', () => {
  it('knows the matter of every point and keeps a run for each', () => {
    const [a, b] = [new THREE.BoxGeometry(), new THREE.BoxGeometry().translate(3, 0, 0)]
    const made = blok([['clay', a], ['wood', b]], { clay: red, wood: blue })!
    expect(made.near).toEqual([red, blue])
    expect(made.geometry.groups.map((g) => g.count)).toEqual([36, 36])
    const kind = made.geometry.getAttribute('jenis')
    expect(kind.getX(0)).not.toBe(kind.getX(24))
  })
  it('does not flicker at the edge', () => {
    expect(jauhkah(70, 75, false)).toBe(false)
    expect(jauhkah(76, 75, false)).toBe(true)
    expect(jauhkah(70, 75, true)).toBe(true)
    expect(jauhkah(66, 75, true)).toBe(false)
  })
})

describe('beku', () => {
  it('rests until it is moved or let go', () => {
    const [scene, group, leaf] = [new THREE.Scene(), new THREE.Group(), new THREE.Group()]
    scene.add(group)
    group.add(leaf)
    const still = beku(group)!
    for (let i = 0; i < 4; i++) scene.updateMatrixWorld()
    leaf.position.x = 2
    scene.updateMatrixWorld()
    expect(leaf.matrixWorld.elements[12]).toBe(0)
    still.cair()
    scene.updateMatrixWorld()
    expect(leaf.matrixWorld.elements[12]).toBe(2)
    group.position.x = 5
    scene.updateMatrixWorld()
    expect(leaf.matrixWorld.elements[12]).toBe(7)
  })
})
