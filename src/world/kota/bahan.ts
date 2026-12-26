import * as THREE from 'three'
import { MUD_COLOR, MUD_HEAD } from '../madinah/mud'

/*
 * The surfaces of the six cities. The pack paints everything in flat colours; those colours stay, kept
 * in the vertices, and each kind of surface gets its own touch over them, laid by world position:
 * hand-laid mud on the houses, trowelled plaster on the mosques, grained wood, woven cloth, paving,
 * rugs, and the small things of metal, glass and clay. With the colour every vertex also says how much
 * of the sky it sees (baked by tools/kota/bina.py): corners, arcades and rooms are soft and deep.
 *
 * Names in the model: lumpur, plaster, lantai, kayu, kain, serba, karpet, air.
 */
const DIR = '/textures/madinah/'
export const KOTA_TEX = {
  mud: `${DIR}dinding_lumpur_nrm.webp`,
  brick: `${DIR}dinding_bata_nrm.webp`,
  grain: `${DIR}plaster_halus_nrm.webp`,
  wood: `${DIR}rough_wood_diff.webp`,
  stone: `${DIR}sandstone_blocks_08_diff.webp`,
  rug: '/textures/kota/sejadah.webp',
}
export type KotaTex = Record<keyof typeof KOTA_TEX, THREE.Texture>
export type Family = 'lumpur' | 'plaster' | 'lantai' | 'kayu' | 'kain' | 'serba' | 'karpet'

/** Shared by all: where the traveller is (the sun's shadow map ends 40 m from there) and how dark it is. */
export const cityUniforms = { uTraveller: { value: new THREE.Vector3() }, uNight: { value: 0 } }

const VERTEX_HEAD = /* glsl */ `
#include <common>
varying vec3 vAt;
varying vec4 vExtra;
varying float vOff;
uniform vec3 uTraveller;
#ifdef KOTA_EXTRA
  attribute vec4 _ekstra;
#endif
`
const VERTEX = /* glsl */ `
#include <project_vertex>
// (Boats are drawn many at once: their pictures lie on the boat, not on the place it floats over.)
vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
{
  vec4 stands = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    stands = instanceMatrix * stands;
  #endif
  vOff = distance((modelMatrix * stands).xz, uTraveller.xz);
}
#ifdef KOTA_EXTRA
  vExtra = _ekstra;
#else
  vExtra = vec4(0.0);
#endif
`

const HEAD = /* glsl */ `
#include <common>
varying vec3 vAt;
varying vec4 vExtra;
varying float vOff;
uniform float uNight;
// The face's own direction in the world, and the plane a picture lies on.
vec3 faceTo;
vec2 layAt;
bool lying;
void layOut(vec3 n) {
  faceTo = n;
  vec3 a = abs(n);
  lying = a.y > max(a.x, a.z);
  layAt = lying ? vAt.xz : a.x > a.z ? vAt.zy : vAt.xy;
}
vec3 bumpOut(vec2 d) {
  vec3 a = abs(faceTo);
  return lying ? vec3(d.x, 0.0, d.y) : a.x > a.z ? vec3(0.0, d.y, d.x) : vec3(d.x, d.y, 0.0);
}
float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`

/** The sun: under roofs and in deep corners there is none, where the shadow map does not say so itself. */
const SUN = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= sunHere;',
)
const LIGHTS = /* glsl */ `
// An open wall sees the sky with one half and the sunny ground with the other: that is full light.
float skySeen = min(1.0, vColor.a * 1.34);
#ifdef KOTA_LOW
  float sunHere = smoothstep(0.2, 0.6, vColor.a);
#else
  float sunHere = mix(1.0, smoothstep(0.16, 0.5, vColor.a), smoothstep(33.0, 40.0, vOff));
#endif
${SUN}
`
const SHADE = /* glsl */ `
#include <aomap_fragment>
{
  // Shade takes some colour from the wall it lies on, so corners turn warm and not grey.
  vec3 soft = mix(vec3(skySeen), vec3(1.0), diffuseColor.rgb * 0.42 * (1.0 - skySeen));
  reflectedLight.indirectDiffuse *= mix(vec3(1.0), soft, 0.92);
  reflectedLight.indirectSpecular *= skySeen;
}
`

interface Recipe {
  extra?: boolean
  head?: string
  /** After the paint is known: `diffuseColor.rgb` holds it (linear). */
  colour?: string
  /** `normal` is in view space here; `faceTo` and `layAt` are set. */
  normal?: string
  rough?: string
  glow?: string
  out?: string
  uniforms?: Record<string, THREE.IUniform>
  side?: THREE.Side
  roughness?: number
  low: boolean
}

function build(name: Family, r: Recipe) {
  const m = new THREE.MeshStandardMaterial({ roughness: r.roughness ?? 0.92, metalness: 0, vertexColors: true, side: r.side ?? THREE.FrontSide })
  m.name = `Kota-${name}`
  // The outer face casts the shadow: cast from the inner one, the sun crept in along the corners of rooms.
  if (name === 'plaster' || name === 'lumpur') m.shadowSide = THREE.FrontSide
  m.defines = { ...m.defines, ...(r.extra ? { KOTA_EXTRA: 1 } : {}), ...(r.low ? { KOTA_LOW: 1 } : { KOTA_HD: 1 }) }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, cityUniforms, r.uniforms)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERTEX_HEAD).replace('#include <project_vertex>', VERTEX)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `${HEAD}\n${r.head ?? ''}`)
      .replace(
        '#include <color_fragment>',
        `layOut(normalize(cross(dFdx(vAt), dFdy(vAt))));
        // The palette is written as on screen; light is reckoned in straight numbers.
        diffuseColor.rgb = pow(vColor.rgb, vec3(2.2));
        ${r.colour ?? ''}`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${r.rough ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${r.normal ?? ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${r.glow ?? ''}`)
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <aomap_fragment>', SHADE)
      .replace('#include <opaque_fragment>', `${r.out ?? ''}\n#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `kota-${name}-${r.low}`
  return m
}

const wrap = (t: THREE.Texture, low: boolean, colour = false) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = low ? 2 : 8
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return { value: t }
}

/** Polished things mirror the sky and the ground: without it metal would be black. */
export const MIRROR = /* glsl */ `
{
  vec3 eye = normalize(vViewPosition);
  vec3 back = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
  vec3 above = vec3(0.6), below = vec3(0.3);
  #if NUM_HEMI_LIGHTS > 0
    above = hemisphereLights[0].skyColor;
    below = hemisphereLights[0].groundColor * 0.6;
  #endif
  vec3 all = mix(below, above, smoothstep(-0.2, 0.45, back.y)) * (0.35 + 0.65 * skySeen);
  float edge = 0.04 + 0.96 * pow(1.0 - saturate(dot(normal, eye)), 5.0);
  outgoingLight += all * mix(vec3(edge * (1.0 - roughnessFactor) * 0.55), diffuseColor.rgb * 0.95, metalnessFactor);
}
`

export function cityMaterials(tex: KotaTex, low: boolean): Record<Family, THREE.MeshStandardMaterial> {
  const [mud, brick, grain] = [wrap(tex.mud, low), wrap(tex.brick, low), wrap(tex.grain, low)]
  const [wood, stone, rug] = [wrap(tex.wood, low, true), wrap(tex.stone, low, true), wrap(tex.rug, low, true)]
  const local = (glsl: string) => glsl.replace('varying vec2 vLay;', 'vec2 vLay;').replace('varying vec3 vMud;', 'vec3 vMud;')
  return {
    // The houses of the lanes: the same mud as Madinah's (mud.ts).
    lumpur: build('lumpur', {
      low,
      extra: true,
      roughness: 1,
      uniforms: { tMud: mud, tBrick: brick },
      head: `${low ? '' : '#define MUD_HD\n'}${local(MUD_HEAD)}`,
      colour: `vLay = layAt;
        vMud = vec3(lying ? 2.0 : vAt.y, vExtra.x * 4.0, 0.5 + 0.2 * sin(layAt.x * 0.61 + 1.9 * sin(layAt.y * 0.47)) + 0.16 * sin(vAt.x * 0.23 + vAt.z * 0.31));
        ${MUD_COLOR}`,
      normal: `normal = normalize(normal + (viewMatrix * vec4(bumpOut(mudPush * ${low ? '0.55' : '0.9'}), 0.0)).xyz);`,
    }),
    plaster: build('plaster', {
      low,
      uniforms: { tGrain: grain },
      head: 'uniform sampler2D tGrain;\nvec2 grainPush;',
      colour: `
        vec3 fine = texture2D(tGrain, layAt / 2.6).rgb;
        float broad = 0.5 + 0.14 * sin(layAt.x * 0.83 + 1.9 * sin(layAt.y * 0.47)) + 0.1 * sin(layAt.y * 1.21 - 1.6 * sin(layAt.x * 0.61 + 2.0));
        float run = 0.0;
        #ifdef KOTA_HD
          vec2 far = lying ? layAt / 11.0 + 0.31 : layAt * vec2(1.0 / 3.1, 1.0 / 34.0) + 0.17;
          vec2 span = fwidth(far) * 1024.0;
          float wide = textureLod(tGrain, far, log2(max(max(span.x, span.y), 1.0))).b;
          broad = lying ? wide : broad;
          run = lying ? 0.0 : wide;
        #endif
        float upright = 1.0 - smoothstep(0.35, 0.7, abs(faceTo.y));
        diffuseColor.rgb *= 1.0 + (fine.b - 0.5) * 0.26 + (broad - 0.5) * 0.3;
        // Rain leaves faint runs, and dust gathers at the foot of a wall.
        diffuseColor.rgb *= 1.0 - upright * 0.12 * smoothstep(0.52, 0.78, run);
        float foot = (1.0 - smoothstep(0.0, 0.85, vAt.y + (broad - 0.5) * 0.9 + (fine.b - 0.5) * 0.4)) * upright;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.375, 0.235) * (0.7 + 0.5 * fine.b), foot * 0.42);
        grainPush = (fine.xy * 2.0 - 1.0) * 0.85;`,
      normal: 'normal = normalize(normal + (viewMatrix * vec4(bumpOut(grainPush), 0.0)).xyz);',
    }),
    // Paving: worn slabs, sand in the joints.
    lantai: build('lantai', {
      low,
      roughness: 0.86,
      uniforms: { tStone: stone, tGrain: grain },
      head: 'uniform sampler2D tStone;\nuniform sampler2D tGrain;\nvec2 grainPush;',
      colour: `
        vec3 slab = texture2D(tStone, layAt / 2.7).rgb / vec3(0.722, 0.569, 0.364);
        vec3 fine = texture2D(tGrain, layAt / 1.9).rgb;
        diffuseColor.rgb *= mix(vec3(1.0), slab * slab, 0.72) * (0.86 + 0.28 * fine.b);
        float strewn = smoothstep(0.5, 0.75, texture2D(tGrain, layAt / 13.0).b * 0.7 + fine.b * 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.36, 0.215), strewn * 0.42);
        grainPush = (fine.xy * 2.0 - 1.0) * 0.45;`,
      normal: 'normal = normalize(normal + (viewMatrix * vec4(bumpOut(grainPush), 0.0)).xyz);',
    }),
    // Wood: the grain runs along the piece (its longest side, told by the vertices).
    kayu: build('kayu', {
      low,
      extra: true,
      roughness: 0.78,
      uniforms: { tWood: wood },
      head: 'uniform sampler2D tWood;',
      colour: `
        {
          float axis = vExtra.y * 2.0;
          float along = axis < 0.5 ? vAt.x : axis < 1.5 ? vAt.y : vAt.z;
          float over = axis < 0.5 ? (lying ? vAt.z : vAt.y) : axis < 1.5 ? (abs(faceTo.x) > abs(faceTo.z) ? vAt.z : vAt.x) : (lying ? vAt.x : vAt.y);
          vec3 g = texture2D(tWood, vec2(over / 0.95 + vExtra.z * 7.3, along / 2.1 + vExtra.z * 3.1)).rgb / vec3(0.262, 0.166, 0.095);
          float tone = dot(g, vec3(0.4, 0.35, 0.25));
          diffuseColor.rgb *= mix(vec3(tone), g, 0.35) * (0.82 + 0.36 * vExtra.z);
        }`,
    }),
    // Cloth: a weave one sees up close, and folds that are only light and dark.
    kain: build('kain', {
      low,
      extra: true,
      roughness: 0.95,
      side: THREE.DoubleSide,
      colour: `
        {
          float close = 1.0 - smoothstep(2.0, 9.0, length(vViewPosition));
          vec2 w = layAt * 210.0;
          float weave = 0.5 + 0.5 * sin(w.x) * sin(w.y);
          float folds = sin(layAt.x * 2.7 + vExtra.z * 20.0 + 1.3 * sin(layAt.y * 1.9)) * 0.5 + sin(layAt.x * 6.1 - layAt.y * 1.1 + vExtra.z * 9.0) * 0.28;
          diffuseColor.rgb *= (1.0 + folds * 0.09) * mix(1.0, 0.86 + 0.28 * weave, close);
          float faded = 0.5 + 0.5 * sin(layAt.x * 0.9 + 2.0 * sin(layAt.y * 0.8 + vExtra.z * 12.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.35, 0.45, 0.2))) * vec3(1.12, 1.0, 0.86), 0.1 + faded * 0.1);
        }`,
      // Light comes through thin cloth, so the underside of an awning keeps its colour.
      out: `
        #if NUM_HEMI_LIGHTS > 0
          outgoingLight += diffuseColor.rgb * hemisphereLights[0].skyColor * 0.1 * (gl_FrontFacing ? 0.35 : 1.0);
        #endif`,
    }),
    // Everything small: glazed clay, brass, gold, window glass, lamps. How rough, how metallic and how bright, vertex by vertex.
    serba: build('serba', {
      low,
      extra: true,
      colour: `
        diffuseColor.rgb *= 0.94 + 0.12 * (0.5 + 0.5 * sin(layAt.x * 3.1 + 1.7 * sin(layAt.y * 2.3)));`,
      rough: 'roughnessFactor = vExtra.x;',
      glow: `
        {
          float lamp = smoothstep(0.8, 1.0, vExtra.z);
          float pane = smoothstep(0.2, 0.34, vExtra.z) * (1.0 - lamp);
          float lit = step(0.34, hash21(floor(vAt.xz * 0.21) + floor(vAt.y * 0.4)));
          totalEmissiveRadiance += vec3(1.0, 0.66, 0.3) * (lamp * (0.35 + 2.3 * uNight) + pane * lit * 1.05 * uNight);
        }`,
      out: MIRROR,
    }),
    // The prayer halls' rugs, one beside the other.
    karpet: build('karpet', {
      low,
      roughness: 1,
      uniforms: { tRug: rug },
      head: 'uniform sampler2D tRug;',
      colour: `
        {
          vec2 at = vec2(vAt.x / 0.9, vAt.z / 1.2);
          // The picture's own blur, taken from the smooth coordinate: no seam between two rugs.
          vec3 r = textureGrad(tRug, at, dFdx(at), dFdy(at)).rgb;
          // (Turned towards the clear green of the pack's own carpets.)
          diffuseColor.rgb = r * vec3(0.92, 1.62, 1.16) * (0.93 + 0.14 * hash21(floor(at)));
        }`,
    }),
  }
}
