import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { API, OBOR, OLD_LAMPS, TIANG, type LampKind, type OldLamp } from './pelita'
import { madinahMaterials } from './materials'
import { MINDED } from './ramai'
import type { Phase } from './worldStore'

/*
 * The old-style lights of pelita.ts, built here from simple shapes: torches on the house walls,
 * wooden posts with a hanging oil lamp, stone braziers. One instanced mesh per material and
 * kind, so a few hundred lamps cost a handful of draw calls. The flames and their glow are
 * shaders (crossed flickering planes and a soft halo facing the camera), lit from dusk to dawn (by day only the hearth that somebody minds).
 */

type Part = 'wood' | 'iron' | 'stone' | 'brass' | 'glass'

const iron = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.7, metalness: 0.6 })
const brass = new THREE.MeshStandardMaterial({ color: '#b08440', roughness: 0.4, metalness: 0.85 })
const glass = new THREE.MeshStandardMaterial({ color: '#d9b77a', roughness: 0.25, transparent: true, opacity: 0.85, emissive: '#ffae45', emissiveIntensity: 0 })

function cyl(rTop: number, rBot: number, h: number, seg = 8) {
  return new THREE.CylinderGeometry(rTop, rBot, h, seg)
}

/** A stick from a to b (a thin cylinder). */
function stick(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const len = a.distanceTo(b)
  const g = cyl(r, r, len, 6)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  g.applyQuaternion(q)
  const mid = a.clone().add(b).multiplyScalar(0.5)
  return g.translate(mid.x, mid.y, mid.z)
}

/** The parts of each kind of lamp in its own frame (see pelita.ts for the frames). */
function shapes(kind: LampKind, yardHeight = false): Partial<Record<Part, THREE.BufferGeometry>> {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  if (kind === 'obor') {
    const y = yardHeight ? OBOR.yardY : OBOR.y
    const base = V(0, y - 0.12, 0.07)
    const top = V(0, y + 0.36, 0.06 + OBOR.out)
    return {
      iron: mergeGeometries([
        new THREE.BoxGeometry(0.1, 0.26, 0.03).translate(0, y, 0.015), // plate on the wall
        stick(V(0, y + 0.02, 0.03), V(0, y + 0.06, 0.2), 0.016), // arm
        new THREE.TorusGeometry(0.05, 0.012, 5, 10).rotateX(Math.PI / 2).translate(0, y + 0.08, 0.2), // ring
        cyl(0.06, 0.045, 0.1).translate(top.x, top.y - 0.02, top.z), // cup
      ])!,
      wood: stick(base, top.clone().add(V(0, -0.06, -0.03)), 0.028),
    }
  }
  if (kind === 'tiang') {
    const { height: H, arm, drop, post } = TIANG
    const ly = H - drop - 0.18
    return {
      stone: new THREE.BoxGeometry(0.42, 0.28, 0.42).translate(0, 0.14, 0),
      wood: mergeGeometries([
        new THREE.BoxGeometry(post, H, post).translate(0, H / 2, 0),
        new THREE.BoxGeometry(arm + 0.12, 0.09, 0.09).translate((arm + 0.12) / 2 - 0.04, H - 0.08, 0),
        stick(V(0.03, H - 0.55, 0), V(0.42, H - 0.1, 0), 0.03), // brace
      ])!,
      iron: stick(V(arm, H - 0.12, 0), V(arm, ly + 0.2, 0), 0.01), // chain
      brass: mergeGeometries([
        new THREE.ConeGeometry(0.15, 0.12, 6).translate(arm, ly + 0.21, 0), // cap
        cyl(0.13, 0.11, 0.035, 6).translate(arm, ly - 0.17, 0), // base
        new THREE.TorusGeometry(0.035, 0.008, 4, 8).translate(arm, ly + 0.29, 0), // hook ring
      ])!,
      glass: cyl(0.12, 0.1, 0.3, 6).translate(arm, ly, 0),
    }
  }
  const h = API.height
  return {
    stone: mergeGeometries([cyl(0.3, 0.38, h - 0.12, 10).translate(0, (h - 0.12) / 2, 0), cyl(0.36, 0.3, 0.1, 10).translate(0, h - 0.07, 0)])!,
    iron: cyl(API.bowl, 0.26, 0.24, 12).translate(0, h + 0.1, 0),
    wood: mergeGeometries([0, 1, 2].map((i) => stick(V(Math.cos(i * 2.1) * 0.3, h + 0.14, Math.sin(i * 2.1) * 0.3), V(-Math.cos(i * 2.1) * 0.22, h + 0.3, -Math.sin(i * 2.1) * 0.22), 0.045)))!,
  }
}

/* ---------- flame and glow shaders ---------- */

const flameMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uTint: { value: new THREE.Color(1.6, 1.6, 1.6) } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying float vSeed;
    uniform float uTime;
    void main() {
      vUv = uv;
      vSeed = float(gl_InstanceID) * 1.618;
      vec3 p = position;
      // Sway and lick upwards: more at the tip.
      float tip = uv.y * uv.y;
      p.x += sin(uTime * 6.0 + vSeed * 3.0) * 0.12 * tip;
      p.z += cos(uTime * 5.3 + vSeed * 2.0) * 0.12 * tip;
      p.y *= 0.9 + 0.18 * sin(uTime * 9.0 + vSeed * 5.0) + 0.06 * sin(uTime * 23.0 + vSeed);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    varying float vSeed;
    uniform float uTime;
    uniform vec3 uTint;
    void main() {
      float x = abs(vUv.x - 0.5) * 2.0;
      float y = vUv.y;
      float wob = sin(y * 9.0 - uTime * 11.0 + vSeed) * 0.07 * y;
      float width = pow(1.0 - y, 0.75) * (0.95 - 0.25 * y);
      float body = smoothstep(width, width * 0.35, abs(x + wob)) * smoothstep(0.0, 0.12, y);
      if (body < 0.02) discard;
      vec3 core = vec3(1.0, 0.95, 0.75);
      vec3 edge = vec3(1.0, 0.42, 0.08);
      vec3 col = mix(edge, core, smoothstep(0.25, 0.9, body) * (1.0 - y * 0.6));
      gl_FragColor = vec4(col * uTint, body);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  toneMapped: false,
})

const glowMaterial = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uStrength: { value: 0 }, uTime: { value: 0 } }]),
  vertexShader: /* glsl */ `
    #include <common>
    #include <fog_pars_vertex>
    varying vec2 vUv;
    varying float vFlick;
    uniform float uTime;
    void main() {
      vUv = uv;
      float seed = float(gl_InstanceID) * 2.31;
      vFlick = 0.85 + 0.1 * sin(uTime * 7.0 + seed) + 0.05 * sin(uTime * 17.0 + seed * 2.0);
      // A square facing the camera, as big as the instance's scale.
      vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float size = length(instanceMatrix[0].xyz);
      vec4 mvPosition = centre + vec4(position.xy * size, 0.0, 0.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    #include <common>
    #include <fog_pars_fragment>
    varying vec2 vUv;
    varying float vFlick;
    uniform float uStrength;
    void main() {
      float d = length(vUv - 0.5) * 2.0;
      float a = pow(max(0.0, 1.0 - d), 2.2) * uStrength * vFlick;
      if (a < 0.003) discard;
      gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * a, a);
      #include <fog_fragment>
    }
  `,
  fog: true,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
})

/** Three crossed planes, base at y = 0 and 1 m tall (scaled per lamp). */
const flameGeometry = (() => {
  const planes = [0, 1, 2].map((i) => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY((i * Math.PI) / 3))
  return mergeGeometries(planes)!
})()
const glowGeometry = new THREE.PlaneGeometry(1, 1)

/** Flame size (width, height) and glow radius by kind. */
const FLAME: Record<LampKind, { w: number; h: number; glow: number }> = {
  obor: { w: 0.2, h: 0.42, glow: 1.5 },
  tiang: { w: 0.06, h: 0.13, glow: 1.1 },
  api: { w: 0.55, h: 0.85, glow: 2.6 },
  unggun: { w: 0.62, h: 0.8, glow: 3 },
}

const GLASS_GLOW: Record<Phase, number> = { day: 0, dusk: 1.6, night: 2.4 }
const HALO: Record<Phase, number> = { day: 0, dusk: 0.55, night: 0.9 }

interface Group {
  key: string
  geometry: THREE.BufferGeometry
  material: THREE.Material
  lamps: OldLamp[]
  shadow: boolean
}

function useGroups(): Group[] {
  const m = madinahMaterials()
  return useMemo(() => {
    const mats: Record<Part, THREE.Material> = { wood: m.wood, iron, stone: m.limewash, brass, glass }
    const out: Group[] = []
    const sets: [string, LampKind, OldLamp[], boolean][] = [
      ['obor', 'obor', OLD_LAMPS.filter((l) => l.kind === 'obor' && l.flame[1] > OBOR.y), false],
      ['obor-pagar', 'obor', OLD_LAMPS.filter((l) => l.kind === 'obor' && l.flame[1] <= OBOR.y), true],
      ['tiang', 'tiang', OLD_LAMPS.filter((l) => l.kind === 'tiang'), false],
      ['api', 'api', OLD_LAMPS.filter((l) => l.kind === 'api'), false],
    ]
    for (const [key, kind, lamps, yard] of sets) {
      if (!lamps.length) continue
      const parts = shapes(kind, yard)
      for (const [part, geometry] of Object.entries(parts) as [Part, THREE.BufferGeometry][]) {
        out.push({ key: `${key}-${part}`, geometry, material: mats[part], lamps, shadow: kind !== 'obor' && part !== 'glass' })
      }
    }
    return out
  }, [m])
}

function Props() {
  const groups = useGroups()
  const refs = useRef<(THREE.InstancedMesh | null)[]>([])
  useLayoutEffect(() => {
    const mtx = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const p = new THREE.Vector3()
    const one = new THREE.Vector3(1, 1, 1)
    groups.forEach((g, k) => {
      const mesh = refs.current[k]
      if (!mesh) return
      g.lamps.forEach((l, i) => mesh.setMatrixAt(i, mtx.compose(p.set(l.x, 0, l.z), q.setFromAxisAngle(up, l.rot), one)))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [groups])
  return (
    <group>
      {groups.map((g, k) => (
        <instancedMesh
          key={g.key}
          ref={(r) => {
            refs.current[k] = r
          }}
          args={[g.geometry, g.material, g.lamps.length]}
          castShadow={g.shadow}
          receiveShadow
        />
      ))}
    </group>
  )
}

/** A small cooking fire, by day. */
const COOKING = { w: 0.4, h: 0.44, glow: 1 }
/** The hearths somebody minds come first: by day only they burn. */
const minded = (l: OldLamp) => l.kind === 'unggun' && MINDED.some(([x, z]) => x === l.x && z === l.z)
const BURNING = [...OLD_LAMPS.filter(minded), ...OLD_LAMPS.filter((l) => !minded(l))]

function Flames({ phase }: { phase: Phase }) {
  const flames = useRef<THREE.InstancedMesh>(null)
  const glows = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mtx = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()
    const day = phase === 'day'
    BURNING.forEach((l, i) => {
      const f = day ? COOKING : FLAME[l.kind]
      const [x, y, z] = l.flame
      // The flame's base sits a little below the wick (its planes start at y = 0).
      flames.current?.setMatrixAt(i, mtx.compose(p.set(x, y - f.h * 0.25, z), q.identity(), s.set(f.w, f.h, f.w)))
      glows.current?.setMatrixAt(i, mtx.compose(p.set(x, y + f.h * 0.15, z), q.identity(), s.setScalar(f.glow)))
    })
    for (const m of [flames.current, glows.current]) {
      if (!m) continue
      m.instanceMatrix.needsUpdate = true
      m.computeBoundingSphere()
      m.count = day ? MINDED.length : BURNING.length
    }
    glass.emissiveIntensity = GLASS_GLOW[phase]
    glowMaterial.uniforms.uStrength.value = HALO[phase]
    // Against the bright sand light added to light would only turn white.
    flameMaterial.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending
    if (day) flameMaterial.uniforms.uTint.value.setRGB(1.05, 0.74, 0.4)
    else flameMaterial.uniforms.uTint.value.setScalar(1.6)
  }, [phase])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    flameMaterial.uniforms.uTime.value = t
    glowMaterial.uniforms.uTime.value = t
  })
  return (
    <group>
      <instancedMesh ref={flames} args={[flameGeometry, flameMaterial, OLD_LAMPS.length]} frustumCulled={false} renderOrder={2} />
      <instancedMesh ref={glows} args={[glowGeometry, glowMaterial, OLD_LAMPS.length]} frustumCulled={false} renderOrder={3} />
    </group>
  )
}

export function Pelita({ phase }: { phase: Phase }) {
  return (
    <group>
      <Props />
      <Flames phase={phase} />
    </group>
  )
}
