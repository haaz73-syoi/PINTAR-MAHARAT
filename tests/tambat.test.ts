import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { collide } from '../src/world/madinah/collide'
import { HOUSES, groundHeight, houseToWorld } from '../src/world/madinah/layout'
import { bodyForbidden, HERD, nearestPost, POSTS, SPECS } from '../src/world/madinah/mounts'
import { HOUSE_POSTS, MOSQUE_POSTS } from '../src/world/madinah/tambat'

/** Somewhere within reach of the post an animal can stand without being pushed away. */
function room(x: number, z: number) {
  for (const r of [1.8, 2.3, 2.8, 3.4])
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2
      const p = new THREE.Vector3(x + Math.sin(a) * r, 0, z + Math.cos(a) * r)
      p.y = groundHeight(p.x, p.z)
      const q = p.clone()
      collide(q, 0, SPECS.kuda.radius)
      if (Math.hypot(q.x - p.x, q.z - p.z) < 0.02 && !bodyForbidden(HERD[1], p.x, p.z, a)) return true
    }
  return false
}

describe('tiang tambat', () => {
  it('setiap rumah ada tiang berhampiran pintunya, dan haiwan muat di sisinya', () => {
    const none = HOUSES.filter((p) => !HOUSE_POSTS[p.i]).map((p) => p.i)
    expect(none).toEqual([])
    for (const p of HOUSES) {
      const post = HOUSE_POSTS[p.i]!
      const [x, z] = houseToWorld(p, p.gateX ?? p.doorX, p.gateX !== null ? p.D / 2 : p.bz1)
      expect(Math.hypot(post.x - x, post.z - z), `rumah ${p.i}`).toBeLessThan(8)
      expect(room(post.x, post.z), `rumah ${p.i} (${post.x.toFixed(1)}, ${post.z.toFixed(1)})`).toBe(true)
    }
  })
  it('setiap masjid ada sepasang tiang di tanah, di luar tangga', () => {
    expect(Object.keys(MOSQUE_POSTS).sort()).toEqual(['abubakar', 'ali', 'birali', 'fath', 'ghamamah', 'qiblatain', 'quba', 'syuhada'])
    for (const [key, list] of Object.entries(MOSQUE_POSTS)) {
      expect(list.length, key).toBe(2)
      for (const p of list) {
        expect(p.y!, key).toBeLessThan(0.4)
        expect(room(p.x, p.z), `${key} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`).toBe(true)
      }
    }
  })
  it('pintu rumah kekal lapang: pemain berjalan lurus masuk tanpa terlanggar tiang', () => {
    for (const p of HOUSES)
      for (let d = 0.6; d < 3; d += 0.2) {
        const [x, z] = houseToWorld(p, p.gateX ?? p.doorX, (p.gateX !== null ? p.D / 2 : p.bz1) + d)
        const post = nearestPost(x, z, 0.6)
        expect(post, `rumah ${p.i}`).toBeNull()
      }
  })
  it('tiang tidak berhimpit', () => {
    for (let i = 0; i < POSTS.length; i++) for (let j = i + 1; j < POSTS.length; j++) expect(Math.hypot(POSTS[i].x - POSTS[j].x, POSTS[i].z - POSTS[j].z)).toBeGreaterThan(1.9)
  })
  it('Barq kuda kedua yang boleh ditunggang, terikat di kawasan kafilah', () => {
    const barq = HERD.find((a) => a.id === 'kuda-barq')!
    expect(barq.role).toBe('ride')
    expect(barq.tiedTo).toBe(nearestPost(barq.pos.x, barq.pos.z))
    const p = barq.pos.clone()
    collide(p, 0, SPECS.kuda.radius, barq)
    expect(p.distanceTo(barq.pos)).toBeLessThan(0.01)
  })
})
