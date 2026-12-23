import * as THREE from 'three'
import { collide } from './collide'
import { groundHeight } from './layout'

/*
 * How bodies move through the world: nobody (traveller, townsperson, horse, camel) may stand in a wall.
 * A move is cut into short steps, so a gallop cannot skip over a thin wall. After every step the body
 * is pushed out of whatever it touches, which makes it slide along walls; if there is no room at all,
 * the step is not taken.
 */

/** One round part of an animal's body: this far ahead of its middle (metres). */
export interface BodyPart {
  at: number
  r: number
  /** Held up over low things (a trough, a mat, a post): only what is taller than this stops it. */
  above?: number
}

/** The most one step may cover: less than any wall's thickness plus a body's half width. */
const STEP = 0.16
/** Deeper than this in a wall is "inside" it (m). */
export const TOUCH = 0.02

const p = new THREE.Vector3()

/** How far a circle standing here would be pushed: 0 when it stands free. */
function push(x: number, y: number, z: number, r: number, self: unknown, above = 0) {
  p.set(x, y, z)
  collide(p, 0, r, self, above)
  return Math.hypot(p.x - x, p.z - z)
}

/** How deep a body in this pose is in something solid (0: standing free). */
export function bodyDepth(parts: BodyPart[], x: number, z: number, heading: number, self?: unknown) {
  const y = groundHeight(x, z)
  const s = Math.sin(heading)
  const c = Math.cos(heading)
  let deep = 0
  for (const b of parts) deep = Math.max(deep, push(x + s * b.at, y, z + c * b.at, b.r, self, b.above))
  return deep
}

export interface Pose {
  x: number
  z: number
  heading: number
}

/** Push a pose out of what it touches; the wall also turns the body a little, so it comes to lie along it. */
function settle(parts: BodyPart[], q: Pose, self: unknown, turn: boolean, passes = 6) {
  const y = groundHeight(q.x, q.z)
  for (let k = 0; k < passes; k++) {
    let worst = 0
    for (const b of parts) {
      const s = Math.sin(q.heading)
      const c = Math.cos(q.heading)
      const x = q.x + s * b.at
      const z = q.z + c * b.at
      const d = push(x, y, z, b.r, self, b.above)
      if (d < 1e-4) continue
      worst = Math.max(worst, d)
      const dx = p.x - x
      const dz = p.z - z
      if (turn && b.at !== 0) q.heading += Math.max(-0.02, Math.min(0.02, ((dx * c - dz * s) / b.at) * 0.3))
      q.x += dx
      q.z += dz
    }
    if (worst < 1e-3) return
  }
}

/**
 * Turn a body to `heading` and move it `dist` forward, solid things in the way: it slides along them.
 * `allowed` may rule out more places (no animal in a house). Returns whether something held it back.
 */
export function moveBody(parts: BodyPart[], a: Pose, heading: number, dist: number, self: unknown, allowed: (q: Pose) => boolean) {
  let turn = heading - a.heading
  turn = Math.atan2(Math.sin(turn), Math.cos(turn))
  const n = Math.max(1, Math.ceil(dist / STEP), Math.ceil(Math.abs(turn) / 0.08))
  let held = false
  const q: Pose = { x: 0, z: 0, heading: 0 }
  const free = () => bodyDepth(parts, q.x, q.z, q.heading, self) < TOUCH && allowed(q)
  for (let i = 0; i < n; i++) {
    const d = dist / n
    const ways: [number, number, number][] = [
      [1, 1, turn / n], // as asked, sliding along what it touches
      [1, 1, 0], // no room to turn: straight on
      [0, 1, turn / n], // a place it may not enter: along its edge
      [1, 0, turn / n],
      [0, 0, turn / n], // no room to go on: only turn
    ]
    let done = false
    for (const [wx, wz, t] of ways) {
      q.heading = a.heading + t
      q.x = a.x + Math.sin(q.heading) * d * wx
      q.z = a.z + Math.cos(q.heading) * d * wz
      settle(parts, q, self, dist > 1e-4)
      // Never thrown farther than the step and the swing of the turn: no jumps, and never out through the far side.
      if (Math.hypot(q.x - a.x, q.z - a.z) > d + Math.abs(t) * 1.6 + 0.03 || !free()) {
        held = true
        continue
      }
      a.x = q.x
      a.z = q.z
      a.heading = q.heading
      done = true
      break
    }
    if (done) continue
    freeBody(parts, a, self)
    return true
  }
  return held
}

/** A body that already stands inside something (put there, or a door shut on it) is let out by the nearest way. */
export function freeBody(parts: BodyPart[], a: Pose, self: unknown) {
  const deep = bodyDepth(parts, a.x, a.z, a.heading, self)
  if (deep < TOUCH) return
  const q = { ...a }
  settle(parts, q, self, true, 24)
  if (bodyDepth(parts, q.x, q.z, q.heading, self) < deep) Object.assign(a, q)
}

/** Walk a person (a circle) by dx, dz: slides along walls, never through them. */
export function moveOnFoot(at: THREE.Vector3, level: number, r: number, dx: number, dz: number, self?: unknown) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / STEP))
  for (let i = 0; i < n; i++) {
    const { x, z } = at
    at.x += dx / n
    at.z += dz / n
    collide(at, level, r, self)
    p.copy(at)
    collide(p, level, r, self)
    // Squeezed between two things: stay, unless already stuck there (then take the way out).
    if (Math.hypot(p.x - at.x, p.z - at.z) > TOUCH) {
      p.set(x, at.y, z)
      collide(p, level, r, self)
      if (Math.hypot(p.x - x, p.z - z) <= TOUCH) {
        at.x = x
        at.z = z
        return
      }
    }
  }
}
