import { useGLTF, useTexture } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { TENTS, type Tent, type TentSize } from './khemah'
import { playerPosition } from './playerState'

/*
 * The Bedouin tents of the caravan ground, built in Blender (tools/blender/khemah): a roof whose sag
 * is a cloth simulation, walls in folds, rugs, bolsters and a sadu curtain inside, a hearth in front.
 * The cloth pictures are drawn thread by thread (kain.py). Here the cloth also lets a little of the
 * sun through and breathes in the wind (still when the device asks for less motion).
 */
const MODEL: Record<TentSize, string> = {
  besar: '/models/khemah/khemah-besar.glb',
  kecil: '/models/khemah/khemah-kecil.glb',
}
const DIR = '/textures/madinah/'
const TEX = {
  bulu: `${DIR}khemah_bulu_diff.webp`,
  cerah: `${DIR}khemah_cerah_diff.webp`,
  weave: `${DIR}khemah_kain_nrm.webp`,
  sadu: `${DIR}khemah_sadu_diff.webp`,
  wood: `${DIR}rough_wood_diff.webp`,
  woodN: `${DIR}rough_wood_nor_gl.webp`,
}
useGLTF.preload(Object.values(MODEL))
useTexture.preload(Object.values(TEX))

/** Past this distance only the cloth is drawn, with few triangles; back in detail a little nearer. */
const FAR = 48
const NEAR = 43

const wind = { value: 0 }

/** Woven cloth: seen from the shaded side it glows with the sun behind it; the free parts stir. */
function cloth(map: THREE.Texture, weave: THREE.Texture, through: number, bump: number, bright: number) {
  const m = new THREE.MeshStandardMaterial({
    map,
    color: new THREE.Color(bright, bright, bright),
    normalMap: weave,
    normalScale: new THREE.Vector2(bump, bump),
    roughness: 0.95,
    side: THREE.DoubleSide,
    vertexColors: true,
  })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind
    sh.uniforms.uThrough = { value: through }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace(
      '#include <project_vertex>',
      `{
        vec3 at = (modelMatrix * vec4(transformed, 1.0)).xyz;
        float gust = sin(uWind * 1.7 + at.x * 0.9 + at.z * 0.6) + 0.5 * sin(uWind * 2.9 + at.x * 2.3 - at.z * 1.4);
        float loose = smoothstep(0.02, 0.5, at.y) * (1.0 - smoothstep(1.2, 1.7, at.y));
        float mat = 1.0 / length(modelMatrix[0].xyz);
        transformed += normal * gust * loose * 0.022 * mat;
        transformed.y += gust * smoothstep(1.8, 2.1, at.y) * 0.014 * mat;
      }
      #include <project_vertex>`,
    )
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uThrough;').replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        {
          float behind = max(0.0, -dot(normal, directionalLights[0].direction));
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * vec3(1.25, 1.05, 0.8) * uThrough * pow(behind, 1.15);
        }
      #endif`,
    )
  }
  m.customProgramCacheKey = () => 'tent-cloth'
  return m
}

function useMaterials() {
  const t = useTexture(TEX)
  return useMemo(() => {
    for (const x of Object.values(t)) {
      x.wrapS = x.wrapT = THREE.RepeatWrapping
      x.anisotropy = 8
      x.flipY = false
      x.needsUpdate = true
    }
    for (const x of [t.bulu, t.cerah, t.sadu, t.wood]) x.colorSpace = THREE.SRGBColorSpace
    const sadu = new THREE.MeshStandardMaterial({ map: t.sadu, normalMap: t.weave, normalScale: new THREE.Vector2(0.5, 0.5), color: new THREE.Color(1.35, 1.35, 1.35), roughness: 0.94, side: THREE.DoubleSide, vertexColors: true })
    return {
      bulu: cloth(t.bulu, t.weave, 0.12, 1.1, 1.7),
      cerah: cloth(t.cerah, t.weave, 0.3, 0.9, 1.15),
      sadu,
      kayu: new THREE.MeshStandardMaterial({ map: t.wood, normalMap: t.woodN, color: new THREE.Color(4, 4.7, 5.4), roughness: 0.88, vertexColors: true }),
      barang: new THREE.MeshStandardMaterial({ color: new THREE.Color(1.5, 1.5, 1.5), roughness: 0.78, vertexColors: true }),
    }
  }, [t])
}

type Mats = ReturnType<typeof useMaterials>

function One({ tent, mats, first }: { tent: Tent; mats: Mats; first: number }) {
  const { nodes } = useGLTF(MODEL[tent.size])
  const near = useRef<THREE.Group>(null)
  const far = useRef<THREE.Mesh>(null)
  const parts = useMemo(() => {
    const of = (name: string) => nodes[name] as THREE.Mesh
    return { kain: of('kain'), sadu: of('sadu'), kayu: of('kayu'), barang: of('barang'), jauh: of('kain-jauh') }
  }, [nodes])
  const check = useRef(first)
  useFrame((_, dt) => {
    check.current -= dt
    if (check.current > 0 || !near.current || !far.current) return
    check.current = 0.4
    const d = Math.hypot(playerPosition.x - tent.x, playerPosition.z - tent.z)
    const detailed = near.current.visible ? d < FAR : d < NEAR
    near.current.visible = detailed
    far.current.visible = !detailed
  })
  const put = (m: THREE.Mesh, material: THREE.Material, cast = true) => (
    <mesh geometry={m.geometry} material={material} position={m.position} quaternion={m.quaternion} scale={m.scale} castShadow={cast} receiveShadow />
  )
  const kain = mats[tent.cloth]
  return (
    <group position={[tent.x, 0, tent.z]} rotation-y={tent.rot}>
      <group ref={near}>
        {put(parts.kain, kain)}
        {put(parts.sadu, mats.sadu, false)}
        {put(parts.kayu, mats.kayu)}
        {put(parts.barang, mats.barang, false)}
      </group>
      <mesh ref={far} visible={false} geometry={parts.jauh.geometry} material={kain} position={parts.jauh.position} quaternion={parts.jauh.quaternion} scale={parts.jauh.scale} />
    </group>
  )
}

export function Khemah() {
  const mats = useMaterials()
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useLayoutEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  useFrame((state) => {
    if (!still) wind.value = state.clock.elapsedTime
  })
  return (
    <group>
      {TENTS.map((t, i) => (
        <One key={i} tent={t} mats={mats} first={i * 0.03} />
      ))}
    </group>
  )
}
