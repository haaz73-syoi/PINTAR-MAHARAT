import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { collide } from '../src/world/madinah/collide'
import { COUNTRY, MOUNTAINS, SURFACES, Surface, countryHeight, inCountry, lowHills, sandHeight, type Mountain } from '../src/world/madinah/medan'
import { gradeAhead, groundHeight, slopePace, zoneAt } from '../src/world/madinah/layout'
import { forbidden } from '../src/world/madinah/mounts'
import raw from '../src/world/madinah/tapak-v2.json'

const drawn: Partial<Record<Mountain, THREE.Mesh>> = {}

beforeAll(async () => {
  for (const id of ['uhud', 'sila'] as const) {
    const file = readFileSync(`public${MOUNTAINS[id].model}`)
    const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(file).buffer, '')
    scene.position.set(...MOUNTAINS[id].at)
    scene.updateMatrixWorld(true)
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) drawn[id] = o as THREE.Mesh
    })
    SURFACES[id] = new Surface(drawn[id]!.geometry, drawn[id]!.matrixWorld, id === 'uhud' ? 40 : 16)
  }
})

/** Walks as Player.tsx does, straight for a point; gives the way travelled. */
function go(from: [number, number], to: [number, number], speed = 7, dt = 1 / 12) {
  const p = new THREE.Vector3(from[0], 0, from[1])
  p.y = groundHeight(p.x, p.z)
  let top = p.y
  let seconds = 0
  let still = 0
  let jump = 0
  const limit = (Math.hypot(to[0] - from[0], to[1] - from[1]) / speed) * 12
  while (seconds < limit) {
    const left = Math.hypot(to[0] - p.x, to[1] - p.z)
    if (left < 1) break
    const heading = Math.atan2(to[0] - p.x, to[1] - p.z)
    const pace = speed * slopePace(gradeAhead(p.x, p.z, heading)) * dt
    const [x, z, y] = [p.x, p.z, p.y]
    p.x += Math.sin(heading) * pace
    p.z += Math.cos(heading) * pace
    collide(p, 0, 0.32)
    p.y = groundHeight(p.x, p.z)
    jump = Math.max(jump, Math.abs(p.y - y))
    still = Math.hypot(p.x - x, p.z - z) < pace * 0.1 ? still + dt : 0
    if (still > 3) break
    top = Math.max(top, p.y)
    seconds += dt
  }
  return { left: Math.hypot(to[0] - p.x, to[1] - p.z), end: p, top, seconds, jump }
}

/** A mountain's highest point. */
function peak(id: Mountain): [number, number, number] {
  const a = drawn[id]!.geometry.getAttribute('position')
  const v = new THREE.Vector3()
  const best = new THREE.Vector3(0, -Infinity, 0)
  for (let i = 0; i < a.count; i++) if (v.fromBufferAttribute(a, i).applyMatrix4(drawn[id]!.matrixWorld).y > best.y) best.copy(v)
  return [best.x, best.z, best.y]
}

describe('bukit dan gunung', () => {
  it('model berada di tempat yang sama seperti pek asal', () => {
    for (const id of ['uhud', 'sila'] as const) expect(raw.sites.find((s) => s.id === id)!.pos).toEqual(MOUNTAINS[id].at)
  })

  it('kaki tepat di atas permukaan yang dilukis', () => {
    const ray = new THREE.Raycaster()
    let seen = 0
    for (const id of ['uhud', 'sila'] as const) {
      const box = new THREE.Box3().setFromObject(drawn[id]!)
      for (let k = 0; k < 40; k++) {
        const x = THREE.MathUtils.lerp(box.min.x, box.max.x, (k * 0.618) % 1)
        const z = THREE.MathUtils.lerp(box.min.z, box.max.z, (k * 0.377 + 0.11) % 1)
        if (!inCountry(x, z)) continue
        ray.set(new THREE.Vector3(x, 900, z), new THREE.Vector3(0, -1, 0))
        const y = ray.intersectObject(drawn[id]!)[0]?.point.y
        if (y === undefined || y < sandHeight(x, z)) continue
        seen++
        expect(Math.abs(countryHeight(x, z)! - y), `${id} ${x},${z}`).toBeLessThan(0.05)
      }
    }
    expect(seen).toBeGreaterThan(30)
  })

  it('dari kota ke puncak Uhud, dan turun balik', () => {
    const [x, z, y] = peak('uhud')
    const up = go([140, -300], [x, z])
    expect(up.left).toBeLessThan(1)
    expect(up.end.y).toBeGreaterThan(y - 3)
    expect(zoneAt(up.end.x, up.end.z)).toBe('uhud')
    console.log(`puncak Uhud ${Math.round(y)} m, ${Math.round(up.seconds / 60)} minit berlari`)
    expect(go([x, z], [140, -400]).left).toBeLessThan(1)
  }, 30000)

  it('dari kota ke puncak Sila\'', () => {
    const [x, z, y] = peak('sila')
    const up = go([-380, 0], [x, z])
    expect(up.left).toBeLessThan(1)
    expect(up.end.y).toBeGreaterThan(y - 3)
    expect(zoneAt(up.end.x, up.end.z)).toBe('sila')
    console.log(`puncak Sila' ${Math.round(y)} m, ${Math.round(up.seconds)} saat berlari`)
  })

  it('Bukit Pemanah: naik dari keempat-empat arah', () => {
    const tops = [[92, -190], [92, -262], [50, -224], [150, -224]].map((a) => go(a as [number, number], [105, -225]))
    console.log('Pemanah', tops.map((t) => `${t.end.y.toFixed(1)} m (tinggal ${t.left.toFixed(1)})`).join(', '))
    for (const t of tops) expect(t.end.y).toBeGreaterThan(12)
  })

  it('bukit rendah di timur, selatan dan barat: sampai ke puncak, dan balik', () => {
    const starts: [number, number][] = [[-60, 380], [800, -150], [-380, 100]]
    lowHills().forEach(({ geometry }, i) => {
      const a = geometry.getAttribute('position')
      let k = 0
      for (let j = 0; j < a.count; j++) if (a.getY(j) > a.getY(k)) k = j
      const top: [number, number] = [a.getX(k), a.getZ(k)]
      const r = go(starts[i], top)
      expect(r.left, `${top}`).toBeLessThan(1)
      expect(r.end.y).toBeGreaterThan(a.getY(k) - 2)
      expect(a.getY(k)).toBeGreaterThan(35)
      expect(go(top, starts[i]).left, `balik ${top}`).toBeLessThan(1)
    })
  }, 30000)

  it('haiwan tidak dilarang di gunung', () => {
    for (const [x, z] of [[600, -900], [1994, -2386], [-789, -252], [1250, -200], [0, -700]]) expect(forbidden(x, z), `${x},${z}`).toBe(false)
  })

  it('ada sempadan, dan gunung yang belum dimuat ditahan di kakinya', () => {
    const p = new THREE.Vector3(9999, 0, -9999)
    collide(p, 0, 0.32)
    expect([p.x, p.z]).toEqual([COUNTRY.x1, COUNTRY.z0])
    const keep = { ...SURFACES }
    delete SURFACES.uhud
    p.set(300, 0, -2000)
    collide(p, 0, 0.32)
    expect(p.z).toBe(-640)
    SURFACES.uhud = keep.uhud
  })

  it('mendaki curam tetap bergerak, kota kekal rata', () => {
    expect(slopePace(0)).toBe(1)
    expect(slopePace(1)).toBeGreaterThan(0.45)
    expect(slopePace(3)).toBeGreaterThan(0.12)
    expect(gradeAhead(0, 150, 1)).toBe(0)
  })
})
