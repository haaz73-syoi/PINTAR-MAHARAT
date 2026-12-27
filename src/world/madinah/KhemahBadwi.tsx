import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useLessMotion } from '../../app/settings'
import { TENTS } from './khemah'
import { playerPosition } from './playerState'
import type { Phase } from './worldStore'
import { useGambar } from '../gambar'

/*
 * The tents of the caravan ground: the owner's Blender model (RAWI-Khemah-Karavan.blend, made ready
 * by tools/blender/khemah/karavan.py). All twelve are drawn together, a few draws in all, in three
 * levels of detail by distance. The weave of the cloth is drawn thread by thread (kain.py); the cloth
 * lets a little of the sun through and stirs in the wind (still when the device asks for less motion).
 */
const MODEL = '/models/khemah/khemah.glb'
const WEAVE = '/textures/madinah/khemah_kain_nrm.webp'
useGLTF.preload(MODEL)
useGambar.preload(WEAVE)

/** Metres at which the near and the middle model give way to the next; a little less on the way back. */
const REACH = [17, 52]
const BACK = 0.88
/** Lantern glass: a glint by day, lit after sunset. */
const GLOW: Record<Phase, number> = { day: 0.25, dusk: 2.2, night: 3 }

const wind = { value: 0 }
const glow = { value: 0 }
const DATA = '#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\n'

/** Everything woven. uv1.x is how far the wind moves a point, uv1.y whether up and down (the roof). */
function makeCloth(weave: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({
    normalMap: weave,
    normalScale: new THREE.Vector2(0.9, 0.9),
    color: new THREE.Color(2.1, 2.1, 2.1),
    roughness: 0.92,
    side: THREE.DoubleSide,
    vertexColors: true,
  })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${DATA}uniform float uWind;`).replace(
      '#include <project_vertex>',
      `{
        mat4 toWorld = modelMatrix * instanceMatrix;
        vec3 at = (toWorld * vec4(transformed, 1.0)).xyz;
        float gust = sin(uWind * 1.7 + at.x * 0.9 + at.z * 0.6) + 0.5 * sin(uWind * 2.9 + at.x * 2.3 - at.z * 1.4);
        transformed += mix(normal * 0.024, vec3(0.0, 0.022, 0.0), uv1.y) * gust * uv1.x / length(toWorld[0].xyz);
      }
      #include <project_vertex>`,
    )
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        {
          float behind = max(0.0, -dot(normal, directionalLights[0].direction));
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.2, 1.05, 0.85) * 0.13 * pow(behind, 1.15);
        }
      #endif`,
    )
  }
  m.customProgramCacheKey = () => 'tent-cloth'
  return m
}

/** Wood, clay, copper and glass in one: uv1.x is 0 matt, 0.5 copper, 1 lantern glass. */
function makeGoods() {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(2.3, 2.3, 2.3), roughness: 0.8, vertexColors: true })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = glow
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${DATA}varying float vKind;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKind = uv1.x;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vKind;\nuniform float uGlow;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vKind > 0.25) roughnessFactor = 0.34;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (vKind > 0.25 && vKind < 0.75) metalnessFactor = 0.6;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vKind > 0.75) totalEmissiveRadiance += vec3(1.0, 0.5, 0.12) * uGlow;')
  }
  m.customProgramCacheKey = () => 'tent-goods'
  return m
}

const PARTS = ['kain-0', 'barang-0', 'kain-1', 'barang-1', 'kain-2'] as const
const levelOf = (part: string) => Number(part.at(-1))

export function Khemah({ phase }: { phase: Phase }) {
  const { nodes } = useGLTF(MODEL)
  const weave = useGambar(WEAVE)
  const still = useLessMotion()
  const mats = useMemo(() => {
    const t = weave.clone()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    t.needsUpdate = true
    return { kain: makeCloth(t), barang: makeGoods() }
  }, [weave])
  const matrices = useMemo(() => {
    const at = TENTS.map((t) => new THREE.Matrix4().makeRotationY(t.rot).setPosition(t.x, 0, t.z))
    return PARTS.map((p) => {
      const own = nodes[p] as THREE.Mesh
      own.updateMatrix()
      return at.map((m) => m.clone().multiply(own.matrix))
    })
  }, [nodes])
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([])
  const level = useRef<number[]>(TENTS.map(() => -1))
  const wait = useRef(0)

  useEffect(() => {
    glow.value = GLOW[phase]
  }, [phase])
  useEffect(() => {
    level.current.fill(-1)
    wait.current = 0
    return () => Object.values(mats).forEach((m) => m.dispose())
  }, [mats, matrices])

  useFrame((state, dt) => {
    if (!still) wind.value = state.clock.elapsedTime
    wait.current -= dt
    if (wait.current > 0) return
    wait.current = 0.25
    let changed = false
    TENTS.forEach((t, i) => {
      const d = Math.hypot(playerPosition.x - t.x, playerPosition.z - t.z)
      const was = level.current[i]
      let now = REACH.findIndex((r, k) => d < (was > k ? r * BACK : r))
      if (now < 0) now = REACH.length
      if (now !== was) {
        level.current[i] = now
        changed = true
      }
    })
    if (!changed) return
    PARTS.forEach((p, k) => {
      const mesh = meshes.current[k]
      if (!mesh) return
      let n = 0
      TENTS.forEach((_, i) => {
        if (level.current[i] === levelOf(p)) mesh.setMatrixAt(n++, matrices[k][i])
      })
      mesh.count = n
      mesh.visible = n > 0
      mesh.instanceMatrix.needsUpdate = true
      if (n) mesh.computeBoundingSphere()
    })
  })

  return (
    <group>
      {PARTS.map((p, k) => (
        <instancedMesh
          key={p}
          ref={(m) => {
            meshes.current[k] = m
          }}
          args={[(nodes[p] as THREE.Mesh).geometry, p.startsWith('kain') ? mats.kain : mats.barang, TENTS.length]}
          visible={false}
          castShadow={p === 'kain-1' || p === 'kain-0' || p === 'barang-0'}
          receiveShadow
        />
      ))}
    </group>
  )
}
