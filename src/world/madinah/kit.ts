import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/*
 * Small geometry kit for Madinah's buildings. Pieces are made in place (world
 * coordinates), sorted by material, and merged: one draw call per material.
 */

export type Mat =
  | 'clay'
  | 'plaster'
  | 'sandstone'
  | 'beige'
  | 'planks'
  | 'wood'
  | 'bark'
  | 'thatch'
  | 'fabric'
  | 'cloth'
  | 'ceiling'
  | 'tile'
  | 'carpet'
  | 'lattice'
  | 'dark'
  | 'gold'
  | 'brass'
  | 'glow'
  | 'porcelain'
  | 'mirror'
  | 'dome'

/** Texture coordinates in metres, projected along each face's main axis, so any piece tiles evenly. */
export function worldUV(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position')
  const n = g.getAttribute('normal')
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i))
    const ay = Math.abs(n.getY(i))
    const az = Math.abs(n.getZ(i))
    let u: number
    let v: number
    if (ay >= ax && ay >= az) {
      u = p.getX(i)
      v = p.getZ(i)
    } else if (ax >= az) {
      u = p.getZ(i)
      v = p.getY(i)
    } else {
      u = p.getX(i)
      v = p.getY(i)
    }
    uv[i * 2] = u
    uv[i * 2 + 1] = v
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

/** A frame that places local pieces: x across the front, z out of the front, y up. */
export class Frame {
  readonly m = new THREE.Matrix4()
  constructor(x: number, z: number, rotY: number, y = 0) {
    this.m.makeRotationY(rotY).setPosition(x, y, z)
  }
  apply(g: THREE.BufferGeometry) {
    return g.applyMatrix4(this.m)
  }
  /** A frame inside this one: at local (x, z), turned by rotY, with its own +z as the new front. */
  child(x: number, z: number, rotY: number) {
    const f = new Frame(0, 0, 0)
    f.m.multiplyMatrices(this.m, new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z))
    return f
  }
}

export class Builder {
  parts = new Map<Mat, THREE.BufferGeometry[]>()
  private tint = new THREE.Color(1, 1, 1)

  /** Colour multiplier for the pieces added next (per house variety). */
  setTint(c: THREE.Color | number) {
    if (typeof c === 'number') this.tint.setScalar(c)
    else this.tint.copy(c)
    return this
  }

  /** Adds a piece; its own UVs are kept with `ownUV` (a whole picture per piece), else metres. */
  add(mat: Mat, g: THREE.BufferGeometry, frame?: Frame, ownUV = false) {
    let geo = g.index ? g.toNonIndexed() : g
    if (frame) frame.apply(geo)
    for (const key of Object.keys(geo.attributes)) {
      if (key !== 'position' && key !== 'normal' && !(ownUV && key === 'uv')) geo.deleteAttribute(key)
    }
    if (!ownUV) geo = worldUV(geo)
    const colors = new Float32Array(geo.getAttribute('position').count * 3)
    for (let i = 0; i < colors.length; i += 3) {
      colors[i] = this.tint.r
      colors[i + 1] = this.tint.g
      colors[i + 2] = this.tint.b
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const list = this.parts.get(mat) ?? []
    list.push(geo)
    this.parts.set(mat, list)
    return geo
  }

  /** A box standing on y0 (its bottom), centred on x/z. */
  box(mat: Mat, w: number, h: number, d: number, x: number, y0: number, z: number, frame?: Frame, rotY = 0) {
    const g = new THREE.BoxGeometry(w, h, d)
    if (rotY) g.rotateY(rotY)
    g.translate(x, y0 + h / 2, z)
    return this.add(mat, g, frame)
  }

  /** A box with softened edges, for hand-plastered walls. */
  soft(mat: Mat, w: number, h: number, d: number, x: number, y0: number, z: number, frame?: Frame, radius = 0.12) {
    const g = new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, w / 4, h / 4, d / 4))
    g.translate(x, y0 + h / 2, z)
    return this.add(mat, g, frame)
  }

  /** A round piece (beam end, column, post) along the y axis unless turned. */
  cylinder(mat: Mat, r0: number, r1: number, h: number, seg: number, place: (g: THREE.BufferGeometry) => void, frame?: Frame) {
    const g = new THREE.CylinderGeometry(r0, r1, h, seg)
    place(g)
    return this.add(mat, g, frame)
  }

  merged() {
    const out = new Map<Mat, THREE.BufferGeometry>()
    for (const [mat, list] of this.parts) {
      const g = mergeGeometries(list, false)
      if (!g) continue
      g.computeBoundingSphere()
      out.set(mat, g)
    }
    return out
  }
}

/** Repeatable 0..1 noise from a position. */
export function hash2(x: number, z: number) {
  const k = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return k - Math.floor(k)
}
