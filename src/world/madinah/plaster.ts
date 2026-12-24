import { useTexture } from '@react-three/drei'
import { useLayoutEffect } from 'react'
import * as THREE from 'three'

/*
 * A real surface for the owner's models that are painted in flat colours (Masjid Nabawi, its gates,
 * the market, the other masjids). The colours stay as they are; walls gain trowel marks, faint
 * weathering and a breath of dust at their foot, laid by world position, so no model has to change.
 * Metal, glass and polished parts are left alone.
 */
const GRAIN = '/textures/madinah/plaster_halus_nrm.webp'
useTexture.preload(GRAIN)

/** masjid: clean and cared for. pasar: a working street, worn and dusty. */
type Wear = 'masjid' | 'pasar'
const WEAR: Record<Wear, { bump: string; tone: string; dust: string; streak: string }> = {
  masjid: { bump: '0.8', tone: '0.3', dust: '0.32', streak: '0.10' },
  pasar: { bump: '1.25', tone: '0.42', dust: '0.75', streak: '0.26' },
}

const done = new WeakSet<THREE.Material>()

function grain(m: THREE.MeshStandardMaterial, tex: THREE.Texture, wear: Wear) {
  if (done.has(m)) return
  done.add(m)
  const w = WEAR[wear]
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
          bool flatOn = an.y > max(an.x, an.z);
          vec2 at = flatOn ? vGrainAt.xz : an.x > an.z ? vGrainAt.zy : vGrainAt.xy;
          vec3 fine = texture2D(tGrain, at / 2.6).rgb;
          float broad = texture2D(tGrain, at / 11.0 + 0.31).b;
          float rough = smoothstep(0.45, 0.75, roughnessFactor) * (1.0 - smoothstep(0.1, 0.4, metalnessFactor));
          diffuseColor.rgb *= 1.0 + rough * ((fine.b - 0.5) * 0.24 + (broad - 0.5) * ${w.tone});
          // Out in the open, dust gathers at the foot of a wall and rain leaves faint runs down it.
          float high = vGrainAt.y;
          float wall = 1.0 - smoothstep(0.35, 0.7, an.y);
          float foot = (1.0 - smoothstep(0.0, 0.9, high + (broad - 0.5) * 0.9 + (fine.b - 0.5) * 0.4)) * wall;
          float run = texture2D(tGrain, at * vec2(1.0 / 3.1, 1.0 / 34.0) + 0.17).b;
          diffuseColor.rgb *= 1.0 - rough * wall * ${w.streak} * smoothstep(0.52, 0.78, run);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.375, 0.235) * (0.7 + 0.5 * fine.b), rough * foot * ${w.dust});
          ${
            wear === 'pasar'
              ? `// Sand trodden over the paving, thick in the joints and hollows.
          float strewn = smoothstep(0.34, 0.62, broad * 0.65 + fine.b * 0.45) * (1.0 - smoothstep(0.10, 0.22, high)) * (flatOn ? 1.0 : 0.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.47, 0.335, 0.19) * (0.62 + 0.62 * fine.b), rough * strewn * 0.94);`
              : ''
          }
          vec2 d = (fine.xy * 2.0 - 1.0) * ${w.bump} * rough;
          vec3 push = flatOn ? vec3(d.x, 0.0, d.y) : an.x > an.z ? vec3(0.0, d.y, d.x) : vec3(d.x, d.y, 0.0);
          normal = normalize((viewMatrix * vec4(normalize(wn + push), 0.0)).xyz);
        }`,
      )
  }
  m.customProgramCacheKey = () => `plaster-grain-${wear}`
  m.needsUpdate = true
}

/** The walls, stone and paving of the V2 masjids, by the names the owner's pack gives its materials. */
const V2_PLAIN = new Set(['chalk', 'white', 'lime', 'rock', 'slate', 'sand', 'path', 'earth', 'ridge', 'shade', 'ash'])

/** Exported for the picture of the masjid (tools/pentas). */
export function lay(tex: THREE.Texture, roots: THREE.Object3D[], wear: Wear = 'masjid') {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  tex.needsUpdate = true
  for (const root of roots)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[])
        if ((m.name.startsWith('Palette') || V2_PLAIN.has(m.name)) && !m.transparent) grain(m, tex, wear)
    })
}

/** Lays the surface on every plain-coloured material of one or two models. */
export function useGrain(model: THREE.Object3D, other?: THREE.Object3D, wear: Wear = 'masjid') {
  const tex = useTexture(GRAIN)
  // Before the first drawing, so the shaders are built once.
  useLayoutEffect(() => lay(tex, other ? [model, other] : [model], wear), [tex, model, other, wear])
}
