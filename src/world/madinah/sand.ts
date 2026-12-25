import * as THREE from 'three'

/*
 * The desert floor. Three photographed sands (ambientCG, CC0; see public/textures/madinah/SUMBER.md)
 * laid by world position: gravelly trodden sand in the town, soft sand at its edge and in the
 * date garden, and wind-rippled sand in the open desert. Each picture holds the surface's
 * direction (R, G) and its height with occlusion (B), so hollows are darker and catch the sun.
 */
const DIR = '/textures/madinah/'
export const SAND_TEX = {
  ripple: `${DIR}pasir_alun_nrm.webp`,
  soft: `${DIR}pasir_lembut_nrm.webp`,
  town: `${DIR}pasir_kota_nrm.webp`,
  townColor: `${DIR}pasir_kota_diff.webp`,
}
export type SandTex = Record<keyof typeof SAND_TEX, THREE.Texture>

const HEAD = /* glsl */ `
uniform sampler2D tRipple;
uniform sampler2D tSoft;
uniform sampler2D tTown;
uniform sampler2D tTownColor;
varying vec2 vGround;
varying float vWind;
vec3 sandDetail;

// The same picture turned and moved, so the eye finds no repeating tile.
vec2 turned(vec2 p, float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)) * p; }
vec3 unturn(vec3 t, float a) { t.xy = (t.xy * 2.0 - 1.0) * mat2(cos(a), -sin(a), sin(a), cos(a)); return t; }

vec3 layer(sampler2D t, vec2 p, float metres, float mixAt) {
  vec3 a = unturn(texture2D(t, p / metres).rgb, 0.0);
  #ifdef SAND_HD
    vec3 b = unturn(texture2D(t, turned(p, 0.55) / (metres * 1.37) + 0.37).rgb, 0.55);
    a = mix(a, b, mixAt);
  #endif
  return a;
}
`

const COLOR = /* glsl */ `
  // Broad, slow noise from the pictures themselves (kilometres of sand never look like one tile).
  float broad = texture2D(tSoft, vGround / 173.0).b;
  float patchy = texture2D(tSoft, turned(vGround, 0.9) / 47.0).b;
  float mixAt = smoothstep(0.3, 0.7, patchy);
  float wind = clamp(vWind + (patchy - 0.5) * 0.7 * step(0.001, vWind), 0.0, 1.0);
  float asSoft = smoothstep(0.08, 0.38, wind);
  float asRipple = smoothstep(0.45, 0.8, wind);

  vec3 townN = layer(tTown, vGround, 2.6, mixAt);
  vec3 townC = texture2D(tTownColor, vGround / 2.6).rgb;
  #ifdef SAND_HD
    townC = mix(townC, texture2D(tTownColor, turned(vGround, 0.55) / 3.562 + 0.37).rgb, mixAt);
  #endif
  vec3 softN = layer(tSoft, vGround, 3.4, mixAt);
  vec3 rippleN = layer(tRipple, vGround, 4.2, mixAt * 0.35);
  sandDetail = mix(mix(townN, softN, asSoft), rippleN, asRipple);

  vec3 windC = mix(vec3(0.52, 0.33, 0.175), vec3(0.62, 0.41, 0.225), broad) * mix(0.72, 1.12, sandDetail.b);
  vec3 sandC = mix(townC * vec3(1.16, 1.06, 0.94) * mix(0.8, 1.08, townN.b), windC, asSoft);
  sandC *= mix(0.86, 1.1, broad * 0.5 + patchy * 0.5);
  diffuseColor.rgb *= sandC;
`

const NORMAL = /* glsl */ `
  {
    // Laid flat on the ground: the picture's x runs east, its y runs south.
    vec3 up = inverseTransformDirection(normal, viewMatrix);
    vec3 bumpy = normalize(up + vec3(sandDetail.x, 0.0, sandDetail.y) * SAND_BUMP);
    normal = normalize((viewMatrix * vec4(bumpy, 0.0)).xyz);
  }
`

/** Damp earth lies over the ground, so it is drawn twice there: three looks at the pictures, no more. */
const DAMP = /* glsl */ `
  float patchy = texture2D(tSoft, turned(vGround, 0.9) / 47.0).b;
  vec3 townN = unturn(texture2D(tTown, vGround / 2.6).rgb, 0.0);
  sandDetail = townN;
  diffuseColor.rgb *= texture2D(tTownColor, vGround / 2.6).rgb * vec3(1.16, 1.06, 0.94) * mix(0.8, 1.08, townN.b);
`

function sandMaterial(tex: SandTex, low: boolean, kind: 'ground' | 'road' | 'harrah' | 'wet', trodden = '#d9d6d2') {
  for (const t of Object.values(tex)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = low ? 4 : 16
    t.needsUpdate = true
  }
  tex.townColor.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: kind === 'ground' })
  if (kind === 'road') {
    // Trodden earth: a little darker, fading into the sand at a ragged edge.
    m.color.set(trodden)
    m.transparent = true
    m.depthWrite = false
    m.polygonOffset = true
    m.polygonOffsetFactor = -2
  }
  if (kind === 'wet') {
    // Earth darkened by the water of the garden's channels.
    m.color.set('#6a5847')
    m.roughness = 0.82
    m.transparent = true
    m.depthWrite = false
    m.polygonOffset = true
    m.polygonOffsetFactor = -1
  }
  if (kind === 'harrah') {
    // Dark ground under the lava field, thinning out into the sand around it.
    m.color.set('#8b8a8c')
    m.transparent = true
    m.depthWrite = false
  }
  m.defines = { ...m.defines, SAND_BUMP: kind === 'road' ? '0.55' : '0.85', ...(low ? {} : { SAND_HD: '' }) }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      tRipple: { value: tex.ripple },
      tSoft: { value: tex.soft },
      tTown: { value: tex.town },
      tTownColor: { value: tex.townColor },
    })
    const road = kind === 'road'
    const strip = kind !== 'ground'
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;\nvarying float vWind;\n${strip ? 'attribute float width;\nvarying vec2 vRoad;' : 'attribute float wind;'}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xz;\nvWind = ${kind === 'ground' ? 'wind' : '0.0'};\n${strip ? 'vRoad = vec2(uv.x, width);' : ''}`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}\n${strip ? 'varying vec2 vRoad;' : ''}`)
      .replace(
        '#include <map_fragment>',
        (kind === 'wet' ? DAMP : COLOR) +
          (road
            ? `float edge = min(vRoad.x, vRoad.y - vRoad.x);
               diffuseColor.a *= smoothstep(0.0, 1.5, edge - patchy * 0.9 - townN.b * 0.35);
               // Seen from afar the pebbles are smaller than a pixel and melt into one flat tone, so the road
               // seemed to appear only underfoot. There a larger print of the same picture takes over
               // (against its mean colour), a little darker, so the way reads from far off.
               float farOff = smoothstep(7.0, 38.0, length(vViewPosition));
               vec3 coarse = texture2D(tTownColor, turned(vGround, 0.3) / 17.0).rgb / vec3(0.4626, 0.3220, 0.1747);
               diffuseColor.rgb *= mix(vec3(1.0), clamp(coarse * 1.3 - 0.3, 0.6, 1.4) * 0.88, farOff);
               // Two worn tracks where the caravans walk.
               float lane = abs(vRoad.x - vRoad.y * 0.5) / vRoad.y;
               diffuseColor.rgb *= 1.0 - 0.1 * smoothstep(0.12, 0.0, abs(lane - 0.17));`
            : strip
              ? `float edge = min(vRoad.x, vRoad.y - vRoad.x);
                 diffuseColor.a *= ${kind === 'wet' ? '0.94 * smoothstep(0.0, 0.85, edge - patchy * 0.9 - townN.b * 0.3);\n                 // Low green growth holds to the damp, in patches, thickest by the water.\n                 float green = smoothstep(0.4, 1.5, edge) * smoothstep(0.15, 0.5, patchy + townN.b * 0.35);\n                 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.15, 0.035) * (0.55 + townN.b * 0.9), green * 0.8)' : '0.85 * smoothstep(0.0, 14.0, edge - patchy * 9.0 - townN.b * 1.5)'};`
              : ''),
      )
      .replace('#include <normal_fragment_maps>', NORMAL)
  }
  m.customProgramCacheKey = () => `sand-${kind}-${low ? 'low' : 'hd'}`
  return m
}

const cache = new Map<string, Record<'ground' | 'road' | 'harrah' | 'wet', THREE.MeshStandardMaterial>>()

/** `trodden`: the tone of the roads (paler in the six cities, as in the pack's pictures). */
export function sandMaterials(tex: SandTex, low: boolean, trodden?: string) {
  const key = `${tex.town.uuid}${low}${trodden}`
  let known = cache.get(key)
  if (!known) {
    known = { ground: sandMaterial(tex, low, 'ground'), road: sandMaterial(tex, low, 'road', trodden), harrah: sandMaterial(tex, low, 'harrah'), wet: sandMaterial(tex, low, 'wet') }
    cache.set(key, known)
  }
  return known
}
