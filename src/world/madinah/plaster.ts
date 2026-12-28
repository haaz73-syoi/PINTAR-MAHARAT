import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import * as PASAR from './bahanPasar'
import { useLowQuality } from './worldStore'
import { useGambar } from '../gambar'

/*
 * A real surface for the owner's models that are painted in flat colours (Masjid Nabawi, its gates,
 * the market, the other masjids). The colours stay as they are; walls gain trowel marks, faint
 * weathering and a breath of dust at their foot, laid by world position, so no model has to change.
 * Metal, glass and polished parts are left alone. This covers most of what the screen shows in the
 * market and the masjids, so every look at the picture is dear: two on High, one on Low, no more.
 */
const GRAIN = '/textures/madinah/plaster_halus_nrm.webp'
const PLAIN = [GRAIN]
const MARKET = [GRAIN, PASAR.BAHAN]
useGambar.preload(PLAIN)
useGambar.preload(MARKET)

/** masjid: clean and cared for. pasar: a working street, worn and dusty. */
type Wear = 'masjid' | 'pasar'
const WEAR: Record<Wear, { bump: string; tone: string; dust: string; streak: string }> = {
  masjid: { bump: '0.8', tone: '0.3', dust: '0.32', streak: '0.10' },
  pasar: { bump: '1.25', tone: '0.42', dust: '0.75', streak: '0.26' },
}

const done = new WeakSet<THREE.Material>()

/** Draws the plain or the full version of the surface from now on. */
function setLow(m: THREE.MeshStandardMaterial, low: boolean) {
  if (Boolean(m.defines?.GRAIN_LOW) === low) return
  const { GRAIN_LOW: _, ...rest } = m.defines ?? {}
  m.defines = low ? { ...rest, GRAIN_LOW: 1 } : rest
  m.needsUpdate = true
}

function grain(m: THREE.MeshStandardMaterial, tex: THREE.Texture, wear: Wear, low: boolean, own: THREE.Texture | null) {
  setLow(m, low)
  if (done.has(m)) return
  done.add(m)
  const w = WEAR[wear]
  // The market knows of every piece what it is made of (bahanPasar.ts).
  const known = wear === 'pasar' && own !== null
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tGrain = { value: tex }
    if (known) Object.assign(sh.uniforms, { tBahan: { value: own }, uPelita: PASAR.shopLamps })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGrainAt;${known ? PASAR.VERTEX_HEAD : ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 grainAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          grainAt = instanceMatrix * grainAt;
        #endif
        vGrainAt = (modelMatrix * grainAt).xyz;${known ? PASAR.VERTEX : ''}`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D tGrain;\nvarying vec3 vGrainAt;${known ? PASAR.HEAD : ''}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float rough = smoothstep(0.45, 0.75, roughnessFactor) * (1.0 - smoothstep(0.1, 0.4, metalnessFactor));
          // The face's own direction (north, east or up) picks the plane the picture lies on.
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          ${known ? `${PASAR.KIND}
          if (kind > 0.5) {
${PASAR.SURFACE}
          } else {` : ''}
          vec3 an = abs(wn);
          bool flatOn = an.y > max(an.x, an.z);
          vec2 at = flatOn ? vGrainAt.xz : an.x > an.z ? vGrainAt.zy : vGrainAt.xy;
          float high = vGrainAt.y;
          float wall = 1.0 - smoothstep(0.35, 0.7, an.y);
          vec3 fine = ${
            // (Inside a branch the card cannot tell by itself how far apart the dots lie.)
            known ? 'textureGrad(tGrain, at / 2.6, (flatOn ? stepX.xz : an.x > an.z ? stepX.zy : stepX.xy) / 2.6, (flatOn ? stepY.xz : an.x > an.z ? stepY.zy : stepY.xy) / 2.6)' : 'texture2D(tGrain, at / 2.6)'
          }.rgb;
          float broad = 0.5 + 0.14 * sin(at.x * 0.83 + 1.9 * sin(at.y * 0.47)) + 0.1 * sin(at.y * 1.21 - 1.6 * sin(at.x * 0.61 + 2.0));
          float run = 0.0;
          #ifndef GRAIN_LOW
            // One more look at the picture: drawn long down a wall for the rain's runs, wide over a floor. The blur is
            // chosen here, so the card takes one sample, not the eight a stretched picture would cost it.
            vec2 far = flatOn ? at / 11.0 + 0.31 : at * vec2(1.0 / 3.1, 1.0 / 34.0) + 0.17;
            vec2 span = ${known ? '(flatOn ? (abs(stepX.xz) + abs(stepY.xz)) / 11.0 : (abs(an.x > an.z ? stepX.zy : stepX.xy) + abs(an.x > an.z ? stepY.zy : stepY.xy)) * vec2(1.0 / 3.1, 1.0 / 34.0))' : 'fwidth(far)'} * 1024.0;
            float wide = textureLod(tGrain, far, log2(max(max(span.x, span.y), 1.0))).b;
            broad = flatOn ? wide : broad;
            run = flatOn ? 0.0 : wide;
          #endif
          diffuseColor.rgb *= 1.0 + rough * ((fine.b - 0.5) * 0.24 + (broad - 0.5) * ${w.tone});
          // Out in the open, dust gathers at the foot of a wall and rain leaves faint runs down it.
          float foot = (1.0 - smoothstep(0.0, 0.9, high + (broad - 0.5) * 0.9 + (fine.b - 0.5) * 0.4)) * wall;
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
          ${known ? '}' : ''}
        }`,
      )
    if (known) sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', PASAR.SHADE).replace('#include <emissivemap_fragment>', PASAR.LAMPS)
  }
  m.customProgramCacheKey = () => `plaster-grain-${wear}`
  m.needsUpdate = true
}

/** The walls, stone and paving of the V2 masjids, by the names the owner's pack gives its materials. */
const V2_PLAIN = new Set(['chalk', 'white', 'lime', 'rock', 'slate', 'sand', 'path', 'earth', 'ridge', 'shade', 'ash'])

/** Exported for the picture of the masjid (tools/pentas). */
export function lay(tex: THREE.Texture, roots: THREE.Object3D[], wear: Wear = 'masjid', low = false, own: THREE.Texture | null = null) {
  const sharp = low ? 2 : 8
  // Only when it changes: sending the picture to the graphics card again would make the walk stutter.
  if (tex.anisotropy !== sharp || tex.wrapS !== THREE.RepeatWrapping) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.anisotropy = sharp
    tex.needsUpdate = true
  }
  for (const root of roots)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[])
        if ((m.name.startsWith('Palette') || V2_PLAIN.has(m.name)) && !m.transparent) grain(m, tex, wear, low, own)
    })
}

/** Lays the surface on every plain-coloured material of one or two models. */
export function useGrain(model: THREE.Object3D, other?: THREE.Object3D, wear: Wear = 'masjid') {
  const [tex, kinds] = useGambar(wear === 'pasar' ? MARKET : PLAIN)
  const own = useMemo(() => (kinds ? PASAR.layersOf(kinds) : null), [kinds])
  useLayoutEffect(() => () => own?.dispose(), [own])
  const low = useLowQuality()
  // Before the first drawing, so the shaders are built once.
  useLayoutEffect(() => lay(tex, other ? [model, other] : [model], wear, low, own), [tex, model, other, wear, low, own])
}
