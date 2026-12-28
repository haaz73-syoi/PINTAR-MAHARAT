import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildHouses } from '../src/world/madinah/houses'
import { openShops, serve, serviceOf } from '../src/world/madinah/layan'
import { buildCrowd, CROWD, moveCrowd, type Person } from '../src/world/madinah/ramai'

/* The seller at the counter: stops working for a customer, says a few words, and goes back to work. */

const dt = 1 / 30
const open = { hush: false, with: null, sold: null }
let imran: Person
const sellers = () => CROWD.people.filter((p) => serviceOf(p))
/** Stand (or walk past at `vz`) at a spot for some seconds; what each seller did, frame by frame. */
function stay(x: number, z: number, seconds: number, market: Parameters<typeof serve>[2] = open, vz = 0) {
  const seen: { clip: string; heading: number }[] = []
  for (let i = 0; i < seconds / dt; i++) {
    const t = { x, z: z + vz * i * dt, vx: 0, vz, room: 0.95 }
    serve(dt, t, market)
    moveCrowd(dt, t)
    seen.push({ clip: imran.clip, heading: imran.heading })
  }
  return seen
}

beforeAll(() => {
  buildHouses()
  buildCrowd()
  openShops(CROWD.people)
})
beforeEach(() => {
  for (const p of sellers()) Object.assign(p, { clip: 'Fold', was: 'Fold', mix: 1, frame: 0, heading: serviceOf(p)!.face })
  openShops(CROWD.people)
  imran = CROWD.people.find((p) => p.model === 'imran' && Math.abs(p.pos.x + 5.9) < 0.01 && Math.abs(p.pos.z - 97.35) < 0.01)!
})

describe('Imran at the perfume counter', () => {
  it('works, notices a customer, speaks, listens, and goes back to work facing the counter', () => {
    const face = imran.heading
    expect(stay(0, 140, 3).every((f) => f.clip === 'Fold')).toBe(true)
    const seen = stay(-3.3, 96.4, 14)
    const said = seen.findIndex((f) => f.clip === 'Talk') * dt
    expect(said).toBeGreaterThan(0.3)
    expect(said).toBeLessThan(1.1)
    const order = seen.map((f) => f.clip).filter((c, i, a) => c !== a[i - 1])
    expect(order).toEqual(['Fold', 'Talk', 'Idle', 'Fold'])
    // Turned towards the customer, not further than the feet allow, and never in one jump.
    expect(Math.max(...seen.map((f) => Math.abs(f.heading - face)))).toBeGreaterThan(0.2)
    expect(Math.max(...seen.map((f) => Math.abs(f.heading - face)))).toBeLessThan(0.56)
    expect(Math.max(...seen.slice(1).map((f, i) => Math.abs(f.heading - seen[i].heading)))).toBeLessThan(0.09)
    expect(imran.heading).toBeCloseTo(face, 1)
  })
  it('is alone in it: the rest of the market does not turn to stare', () => {
    stay(-3.3, 96.4, 1.5)
    expect(sellers().filter((p) => serviceOf(p)!.stage !== 'work')).toEqual([imran])
    expect(sellers().length).toBeGreaterThan(3)
  })
  it('lets those pass who only walk by, and is still during the prayer call', () => {
    expect(stay(-3, 90, 6, open, 2).some((f) => f.clip === 'Talk')).toBe(false)
    expect(stay(-3.3, 96.4, 4, { ...open, hush: true }).some((f) => f.clip === 'Talk')).toBe(false)
  })
  it('a sale is thanked for by the one who sold, and by nobody else', () => {
    const cloth = CROWD.people.find((p) => p.id === 'kain')!
    stay(cloth.pos.x + 2.2, cloth.pos.z, 0.1, { ...open, with: 'kain' })
    expect(cloth.clip).toBe('Talk')
    stay(cloth.pos.x + 2.2, cloth.pos.z, 6, { ...open, with: 'kain' })
    expect(cloth.clip).toBe('Idle')
    stay(cloth.pos.x + 2.2, cloth.pos.z, dt, { ...open, with: 'kain', sold: 'kain' })
    stay(cloth.pos.x + 2.2, cloth.pos.z, dt * 2, { ...open, with: 'kain' })
    expect(cloth.clip).toBe('Talk')
    expect(sellers().filter((p) => p !== cloth && serviceOf(p)!.stage !== 'work')).toEqual([])
  })
})
