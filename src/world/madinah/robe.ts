import * as THREE from 'three'

/**
 * The v3 characters carry two sets of bone weights (tools/blender/watak/v3):
 * set 0, the robe hangs from the waist on its own bones and swings as one cloth (standing, walking);
 * set 1, the robe follows the thighs and shins (running and riding, as in the v1 models).
 * `legs` (0..1) blends from the first to the second, so the cloth never jumps.
 */
export function addRobe(model: THREE.Object3D) {
  const legs = { value: 0 }
  const blend = (s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string }) => {
    s.uniforms.robeLegs = legs
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 _sendi_b;\nattribute vec4 _berat_b;\nuniform float robeLegs;')
      .replace(
        '#include <skinbase_vertex>',
        `#include <skinbase_vertex>
        #ifdef USE_SKINNING
          mat4 cloth = boneMatX * skinWeight.x + boneMatY * skinWeight.y + boneMatZ * skinWeight.z + boneMatW * skinWeight.w;
          if (robeLegs > 0.) cloth = cloth * (1. - robeLegs) + robeLegs * (getBoneMatrix(_sendi_b.x) * _berat_b.x + getBoneMatrix(_sendi_b.y) * _berat_b.y + getBoneMatrix(_sendi_b.z) * _berat_b.z + getBoneMatrix(_sendi_b.w) * _berat_b.w);
          boneMatX = boneMatY = boneMatZ = boneMatW = cloth;
        #endif`,
      )
  }
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  depth.onBeforeCompile = blend
  depth.customProgramCacheKey = () => 'jubah-bayang'
  let found = false
  model.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh
    if (!mesh.isSkinnedMesh || !mesh.geometry.getAttribute('_sendi_b')) return
    found = true
    const m = mesh.material as THREE.Material
    m.onBeforeCompile = blend
    m.customProgramCacheKey = () => 'jubah'
    mesh.customDepthMaterial = depth
  })
  if (!found) return null
  /** Called every frame with the wanted blend; it eases there in about a third of a second. */
  return (wanted: number, dt: number) => {
    legs.value += (wanted - legs.value) * (1 - Math.exp(-dt * 9))
    if (Math.abs(wanted - legs.value) < 0.002) legs.value = wanted
  }
}
