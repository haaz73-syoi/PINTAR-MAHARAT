import { useTexture } from '@react-three/drei'
import { useLayoutEffect } from 'react'
import * as THREE from 'three'

/*
 * Fine plaster grain for the owner's models that are painted in flat colours (Masjid Nabawi, its
 * gates, the market). The colours stay as they are; the surface gains trowel marks and faint
 * weathering, laid by world position, so no model has to change. Metal and polished parts are left alone.
 */
const GRAIN = '/textures/madinah/plaster_halus_nrm.webp'
useTexture.preload(GRAIN)

const done = new WeakSet<THREE.Material>()

function grain(m: THREE.MeshStandardMaterial, tex: THREE.Texture) {
  if (done.has(m)) return
  done.add(m)
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tGrain = { value: tex }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrainAt;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 grainAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          grainAt = instanceMatrix * grainAt;
        #endif
        vGrainAt = (modelMatrix * grainAt).xyz;`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tGrain;\nvarying vec3 vGrainAt;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // The face's own direction (north, east or up) picks the plane the picture lies on.
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          vec3 an = abs(wn);
          vec2 at = an.y > max(an.x, an.z) ? vGrainAt.xz : an.x > an.z ? vGrainAt.zy : vGrainAt.xy;
          vec3 fine = texture2D(tGrain, at / 2.6).rgb;
          float broad = texture2D(tGrain, at / 11.0 + 0.31).b;
          float rough = smoothstep(0.45, 0.75, roughnessFactor) * (1.0 - smoothstep(0.1, 0.4, metalnessFactor));
          diffuseColor.rgb *= 1.0 + rough * ((fine.b - 0.5) * 0.22 + (broad - 0.5) * 0.3);
          vec2 d = (fine.xy * 2.0 - 1.0) * 0.8 * rough;
          vec3 push = an.y > max(an.x, an.z) ? vec3(d.x, 0.0, d.y) : an.x > an.z ? vec3(0.0, d.y, d.x) : vec3(d.x, d.y, 0.0);
          normal = normalize((viewMatrix * vec4(normalize(wn + push), 0.0)).xyz);
        }`,
      )
  }
  m.customProgramCacheKey = () => 'plaster-grain'
  m.needsUpdate = true
}

/** Exported for the picture of the masjid (tools/pentas). */
export function lay(tex: THREE.Texture, roots: THREE.Object3D[]) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  tex.needsUpdate = true
  for (const root of roots)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[])
        if (m.name.startsWith('Palette') && !m.transparent) grain(m, tex)
    })
}

/** Lays the grain on every plain-coloured (palette) material of one or two models. */
export function useGrain(model: THREE.Object3D, other?: THREE.Object3D) {
  const tex = useTexture(GRAIN)
  // Before the first drawing, so the shaders are built once.
  useLayoutEffect(() => lay(tex, other ? [model, other] : [model]), [tex, model, other])
}
