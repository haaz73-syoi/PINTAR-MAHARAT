import * as THREE from 'three'
import { Frame, hash2, type Builder } from './kit'

/** A palm-leaf basket heaped with dates (the garden's, and the one its worker holds). */
export function basket(b: Builder, x: number, z: number, s: number) {
  const f = new Frame(x, z, hash2(x, z) * 6)
  b.setTint(1.05)
  b.add('thatch', new THREE.CylinderGeometry(0.29 * s, 0.2 * s, 0.34 * s, 18, 3, true).translate(0, 0.17 * s, 0), f)
  b.add('thatch', new THREE.TorusGeometry(0.29 * s, 0.028 * s, 6, 20).rotateX(Math.PI / 2).translate(0, 0.34 * s, 0), f)
  // Full to the brim: no ground shows between the dates.
  b.setTint(0.22)
  b.add('clay', new THREE.SphereGeometry(0.28 * s, 16, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 1).translate(0, 0.295 * s, 0), f)
  b.setTint(1.05)
  for (const t of [-1, 1]) b.add('thatch', new THREE.TorusGeometry(0.075 * s, 0.014 * s, 5, 10, Math.PI).translate(0, 0.36 * s, 0).rotateY(Math.PI / 2).translate(t * 0.29 * s, 0, 0), f)
}
