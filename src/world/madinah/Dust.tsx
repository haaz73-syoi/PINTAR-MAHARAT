import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useLessMotion } from '../../app/settings'
import { inCountry } from './medan'
import { groundHeight } from './layout'
import { HERD, ride, SPECS, type Animal } from './mounts'
import { playerHeading, playerLevel, playerPosition } from './playerState'

/*
 * Dust off the sand: a puff at each hoof as an animal walks, clouds behind it as it gallops, and a
 * little at the traveller's own steps. One draw call; the puffs live wholly in the shader (each is
 * written once, when it is born), so the cost per frame is a handful of numbers.
 */

const vertexShader = /* glsl */ `
  attribute vec4 birth;   // x, ground, z, when
  attribute vec4 drift;   // velocity, life
  attribute vec3 look;    // size, strength, seed
  uniform float uTime;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vHeight;
  varying float vAge;
  void main() {
    float age = (uTime - birth.w) / drift.w;
    vUv = uv - 0.5;
    vSeed = look.z;
    vAge = clamp(age, 0.0, 1.0);
    if (age < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    // Thrown up fast, then slowed by the air and left hanging.
    float gone = (1.0 - exp(-3.2 * age)) / 3.2;
    vec3 at = birth.xyz + drift.xyz * drift.w * gone;
    float size = look.x * mix(0.35, 1.0, 1.0 - pow(1.0 - age, 2.4));
    at.y += size * 0.3;
    float turn = look.z * 6.283 + (look.z - 0.5) * age * 1.6;
    vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * position.xy * size;
    vec4 eye = viewMatrix * vec4(at, 1.0);
    vec4 worldQ = inverse(viewMatrix) * vec4(q, 0.0, 0.0);
    vHeight = at.y + worldQ.y - birth.y;
    eye.xy += q;
    // Quick to appear, slow to settle; never a grey sheet right against the lens.
    vAlpha = look.y * smoothstep(0.0, 0.08, age) * pow(1.0 - age, 1.6) * smoothstep(1.2, 4.5, -eye.z);
    gl_Position = projectionMatrix * eye;
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vHeight;
  varying float vAge;
  float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y);
  }
  void main() {
    float r = length(vUv) * 2.0;
    if (r > 1.0) discard;
    vec2 p = vUv * 4.0 + vSeed * 57.0;
    float cloud = n(p) * 0.5 + n(p * 2.3 + vAge) * 0.3 + n(p * 5.1) * 0.2;
    // Ragged as it thins out, and melting into the ground instead of being cut by it.
    float a = vAlpha * smoothstep(1.0, 0.1, r + (cloud - 0.45) * 1.5) * mix(1.0, cloud * 1.7, 0.5 + vAge * 0.5);
    a *= smoothstep(-0.02, 0.22, vHeight);
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor * mix(0.72, 1.12, cloud), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/** Sand underfoot: not paving, carpet, a house's floor or the market's. */
function onSand(x: number, z: number) {
  return inCountry(x, z) || groundHeight(x, z) < 0.005
}

/** The puffs and what raises them; `few` for the light version. */
function makeDust(few: boolean) {
  const count = few ? 70 : 240
  const g = new THREE.InstancedBufferGeometry()
  const quad = new THREE.PlaneGeometry(1, 1)
  g.index = quad.index
  g.setAttribute('position', quad.getAttribute('position'))
  g.setAttribute('uv', quad.getAttribute('uv'))
  const make = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(count * n), n).setUsage(THREE.DynamicDrawUsage)
  const birth = make(4)
  const drift = make(4)
  const look = make(3)
  for (let i = 0; i < count; i++) {
    birth.setW(i, -1e3)
    drift.setW(i, 1)
  }
  g.setAttribute('birth', birth)
  g.setAttribute('drift', drift)
  g.setAttribute('look', look)
  g.instanceCount = count
  const mat = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() } },
  })
  const mesh = new THREE.Mesh(g, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  let next = 0
  const puff = (x: number, z: number, vx: number, vy: number, vz: number, size: number, strength: number, life: number) => {
    birth.setXYZW(next, x, groundHeight(x, z), z, mat.uniforms.uTime.value)
    drift.setXYZW(next, vx, vy, vz, life)
    look.setXYZ(next, size, strength, Math.random())
    for (const a of [birth, drift, look]) {
      a.addUpdateRange(next * a.itemSize, a.itemSize)
      a.needsUpdate = true
    }
    next = (next + 1) % count
  }

  const state = { beat: new Map<string, number>(), last: playerPosition.clone(), walked: 0, side: 1 }

  /** Four hoof beats to a stride; the harder the gallop, the more sand each one throws. */
  function hooves(a: Animal) {
    const now = Math.floor(a.phase * 4)
    const before = state.beat.get(a.id)
    state.beat.set(a.id, now)
    if (before === undefined || before === now || a.speed < 0.35) return
    if (a.pos.distanceToSquared(playerPosition) > 70 * 70 || !onSand(a.pos.x, a.pos.z)) return
    const s = SPECS[a.kind]
    const run = THREE.MathUtils.clamp((a.speed - s.walk) / (s.run - s.walk), 0, 1)
    const [sin, cos] = [Math.sin(a.heading), Math.cos(a.heading)]
    const many = Math.round((few ? 1 : 2) + run * (few ? 1 : 3))
    // On a slow machine several beats fall within one frame: lay them back along the way it came.
    const beats = (now - before + 4) % 4
    const stride = (s.walkLoop + (s.runLoop - s.walkLoop) * run) / 4
    for (let k = 0; k < beats * many; k++) {
      const beat = (now - Math.floor(k / many) + 4) % 4
      const side = beat < 2 ? 0.2 : -0.2
      const fore = (beat % 2 ? 0.62 : -0.62) - Math.floor(k / many) * stride - Math.random() * stride * run
      const x = a.pos.x + sin * fore + cos * side
      const z = a.pos.z + cos * fore - sin * side
      // Kicked back and outwards, and carried on a little by the animal's own wind.
      const back = -a.speed * rnd(0.02, 0.16)
      const out = Math.sign(side) * rnd(0.1, 0.5 + run * 0.9)
      puff(
        x + rnd(-0.12, 0.12),
        z + rnd(-0.12, 0.12),
        sin * back + cos * out + 0.25,
        rnd(0.15, 0.35) + run * rnd(0.3, 1.1),
        cos * back - sin * out + 0.1,
        rnd(0.6, 1) + run * rnd(0.8, 2),
        rnd(0.55, 0.7) + run * rnd(0.05, 0.25),
        rnd(0.9, 1.4) + run * rnd(0.4, 1.3),
      )
    }
  }

  /** The traveller's own feet: a breath of dust at a walk, more at a run. */
  function steps(dt: number) {
    const moved = Math.hypot(playerPosition.x - state.last.x, playerPosition.z - state.last.z)
    state.last.copy(playerPosition)
    if (ride.phase !== 'none' && ride.phase !== 'approach') return
    if (moved > 2 || playerLevel.value !== 0 || dt <= 0) return
    const speed = moved / dt
    if (speed < 0.6) return
    const run = THREE.MathUtils.clamp((speed - 2) / 4.5, 0, 1)
    state.walked += moved
    if (state.walked < 0.62 + run * 0.75) return
    state.walked = 0
    state.side = -state.side
    const [sin, cos] = [Math.sin(playerHeading.value), Math.cos(playerHeading.value)]
    const x = playerPosition.x + cos * state.side * 0.11
    const z = playerPosition.z - sin * state.side * 0.11
    if (!onSand(x, z)) return
    const many = run > 0.4 && !few ? 2 : 1
    for (let i = 0; i < many; i++)
      puff(x, z, -sin * rnd(0, 0.5) + rnd(-0.15, 0.3), rnd(0.12, 0.25) + run * 0.35, -cos * rnd(0, 0.5) + rnd(-0.15, 0.15), rnd(0.3, 0.45) + run * rnd(0.25, 0.6), rnd(0.32, 0.42) + run * 0.14, rnd(0.7, 1) + run * 0.4)
  }

  return {
    mesh,
    update(rawDt: number, color: THREE.Color) {
      const dt = Math.min(rawDt, 0.1)
      mat.uniforms.uTime.value += dt
      mat.uniforms.uColor.value.copy(color)
      for (const a of HERD) hooves(a)
      steps(dt)
    },
    dispose() {
      g.dispose()
      mat.dispose()
    },
  }
}

export function Dust({ low, color }: { low: boolean; color: THREE.Color }) {
  const calm = useLessMotion()
  const dust = useMemo(() => makeDust(low || calm), [low, calm])
  useEffect(() => () => dust.dispose(), [dust])
  useFrame((_, dt) => dust.update(dt, color))
  return <primitive object={dust.mesh} />
}
