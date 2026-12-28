import * as THREE from 'three'

/*
 * What the things of the market are made of. The owner's model is one flat-painted piece; the tool
 * tools/pasar/bahan.mjs knows every plank, awning, basket and jar in it and wrote that into the corners:
 * _bahan (kind / 8, a number of its own, how shut in it is, height above its own foot) and _arah (the long
 * way of a plank or a cloth; the way out from the middle of a basket or a jar).
 * Here each kind gets its own surface from one small picture of four layers (tools/pasar/tekstur.py):
 * grain along the wood, woven cloth, coiled basket, thrown clay. One look at a picture for every spot, as before.
 */
export const BAHAN = '/textures/madinah/bahan_pasar_nrm.webp'
const SIZE = 512
const LAYERS = 4

/** How bright the shops' lamps burn (Pasar.tsx sets it by the hour). Their light is baked into the model: _arah.w. */
export const shopLamps = { value: 0 }

/** The picture's four squares as layers of their own, so that none borrows from its neighbour from afar. */
export function layersOf(picture: THREE.Texture) {
  const c = document.createElement('canvas')
  c.width = SIZE
  c.height = SIZE * LAYERS
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(picture.image as CanvasImageSource, 0, 0)
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, SIZE, SIZE * LAYERS).data.buffer), SIZE, SIZE, LAYERS)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

export const VERTEX_HEAD = /* glsl */ `
attribute vec4 _bahan;
attribute vec4 _arah;
varying vec4 vBahan;
varying vec3 vArah;
varying float vPelita;`
export const VERTEX = /* glsl */ `
vBahan = _bahan;
vArah = mat3(modelMatrix) * _arah.xyz;
vPelita = _arah.w * _arah.w * 3.0;`

export const HEAD = /* glsl */ `
uniform sampler2DArray tBahan;
uniform float uPelita;
varying float vPelita;
varying vec4 vBahan;
varying vec3 vArah;`

/**
 * The walls and the things on them are drawn apart, each with a surface of its own. In one piece every dot
 * of the market was worked out both ways (graphics cards run dots in groups), a tenth more work in the lane.
 */
const apart = new WeakMap<THREE.Object3D, THREE.Object3D>()
export function wallsAndThings(model: THREE.Object3D) {
  const before = apart.get(model)
  if (before) return before
  const scene = model.clone(true)
  const meshes: THREE.Mesh[] = []
  scene.traverse((o) => void ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.hasAttribute('_bahan') && meshes.push(o as THREE.Mesh)))
  const own = new Map<THREE.Material, THREE.Material>()
  for (const mesh of meshes) {
    const { index } = mesh.geometry
    const bahan = mesh.geometry.getAttribute('_bahan')
    if (!index || Array.isArray(mesh.material)) continue
    const walls: number[] = []
    const things: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
      ;(Math.floor(bahan.getX(a) * 7.97 + 0.5) > 0 ? things : walls).push(a, b, c)
    }
    if (!things.length) continue
    const with_ = (list: number[]) => {
      const g = new THREE.BufferGeometry()
      for (const [name, a] of Object.entries(mesh.geometry.attributes)) g.setAttribute(name, a)
      g.setIndex(list)
      return g
    }
    let material = own.get(mesh.material)
    if (!material) {
      material = mesh.material.clone()
      material.userData.barang = true
      own.set(mesh.material, material)
    }
    const other = new THREE.Mesh(with_(things), material)
    other.name = `${mesh.name}-barang`
    mesh.geometry = with_(walls)
    mesh.add(other)
  }
  apart.set(model, scene)
  return scene
}

/** Before the surface: which kind this is, and how large a dot of the screen is here (metres). */
export const KIND = /* glsl */ `
float kind = floor(vBahan.x * 7.97 + 0.5);
vec3 stepX = dFdx(vGrainAt);
vec3 stepY = dFdy(vGrainAt);`

/** The surface of wood (1), cloth (2), basket (3), clay (4), leaves (5) and glazed bottles (6). `wn`: the face's direction. */
export const SURFACE = /* glsl */ `
if (kind > 5.5) {
  // Glazed: thick at the foot, thin and bright at the neck, and it shines.
  diffuseColor.rgb *= 0.78 + 0.3 * vBahan.y + 0.5 * vBahan.w;
  roughnessFactor = 0.2;
} else if (kind > 4.5) {
  // No two fronds quite the same green.
  diffuseColor.rgb *= 0.82 + 0.36 * vBahan.y;
} else {
  vec3 own = vGrainAt + vBahan.y * vec3(3.7, 1.3, 5.3);
  vec3 across;
  vec3 along;
  vec2 where;
  float tile = kind < 1.5 ? 0.8 : kind < 2.5 ? 0.2 : kind < 3.5 ? 0.24 : 0.55;
  if (kind < 2.5) {
    // Laid along the piece, on whichever of its sides one sees.
    along = normalize(vArah);
    vec3 one = normalize(cross(along, abs(along.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 two = cross(along, one);
    across = abs(dot(wn, one)) > abs(dot(wn, two)) ? two : one;
    where = vec2(dot(own, across), dot(own, along)) / tile;
    if (abs(dot(wn, along)) > 0.75) where = vec2(dot(own, one), dot(own, two)) / tile;
  } else {
    // Round about its middle.
    vec3 out1 = vArah + vec3(1e-4, 0.0, 0.0);
    along = vec3(0.0, 1.0, 0.0);
    across = normalize(vec3(-out1.z, 0.0, out1.x));
    where = vec2(atan(out1.z, out1.x) * 0.159155 * (kind < 3.5 ? 7.0 : 3.0) + vBahan.y, own.y / tile);
  }
  float dot1 = sqrt(length(stepX) * length(stepY));
  vec3 t = textureLod(tBahan, vec3(where, kind - 1.0), log2(max(dot1 * 512.0 / tile, 1.0))).rgb;
  float tone = t.b - 0.5;
  vec2 d = (t.xy * 2.0 - 1.0) * vec2(1.0, -1.0);
  float slow = 0.5 * sin(own.x * 1.7 + 1.3 * sin(own.z * 2.3)) * sin(own.z * 1.1 + own.y * 2.1);
  if (kind < 1.5) {
    // Every board its own shade; the sun bleaches what lies open.
    diffuseColor.rgb *= (0.80 + 0.42 * vBahan.y) * (1.0 + tone * 1.5);
    float open = (1.0 - vBahan.z) * smoothstep(0.3, 0.9, wn.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.34, 0.44, 0.22))) * vec3(1.25, 1.12, 0.98), 0.3 * open);
    roughnessFactor = clamp(0.72 - tone * 0.35, 0.4, 0.95);
    d *= 1.0;
  } else if (kind < 2.5) {
    diffuseColor.rgb *= (0.93 + 0.14 * vBahan.y) * (1.0 + tone * 1.1 + slow * 0.16);
    roughnessFactor = 0.96;
    d *= 0.55;
  } else if (kind < 3.5) {
    diffuseColor.rgb *= (0.86 + 0.24 * vBahan.y) * (1.0 + tone * 1.5);
    roughnessFactor = 0.86;
    d *= 0.9;
  } else {
    // Water draws up into the foot of a jar.
    float damp = 1.0 - smoothstep(0.03, 0.2 + 0.25 * tone, vBahan.w);
    diffuseColor.rgb *= (0.88 + 0.22 * vBahan.y) * (1.0 + tone * 0.75 + slow * 0.12) * (1.0 - 0.16 * damp);
    roughnessFactor = 0.74 - 0.16 * damp;
    d *= 0.8;
  }
  // The street's dust on whatever stands in it.
  float foot = (1.0 - smoothstep(0.0, 0.34, vGrainAt.y + tone * 0.35)) * (1.0 - smoothstep(0.35, 0.7, abs(wn.y)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.375, 0.235) * (1.0 + tone * 0.6), foot * 0.5);
  normal = normalize((viewMatrix * vec4(normalize(wn + across * d.x + along * d.y), 0.0)).xyz);
}`

/** The whole of it, for the drawing that holds only things. */
export const THINGS = /* glsl */ `
#include <normal_fragment_maps>
{
  vec3 wn = inverseTransformDirection(normal, viewMatrix);
${KIND}
${SURFACE}
}`

/** An oil flame, softened: a stronger orange turned blue glass green and the whole row one colour. */
export const LAMP_TINT = 'vec3(1.0, 0.74, 0.47)'

/** The light of the shops' own lamps, on counters, walls and posts. */
export const LAMPS = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * ${LAMP_TINT} * (vPelita * uPelita);`

/** Under roofs and behind counters less of the sky's light comes in (never touches the sun's own). */
export const SHADE = /* glsl */ `
#include <aomap_fragment>
{
  #ifdef GRAIN_LOW
    float shut = vBahan.z * vBahan.z * 0.5;
  #else
    // (High quality adds soft corners of its own.)
    float shut = vBahan.z * vBahan.z * 0.38;
  #endif
  reflectedLight.indirectDiffuse *= 1.0 - shut;
  reflectedLight.indirectSpecular *= 1.0 - shut;
}`

/** Somebody standing by the shops takes their lamps' light too (`lamps` from lampsAt in pasar.ts). */
export function litByLamps(m: THREE.Material, lamps: THREE.Vector3) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uPelita = shopLamps
    s.uniforms.lamps = { value: lamps }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 lamps;\nvarying float vLamps;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvLamps = max(0., 0.3 * length(lamps) + 0.7 * dot(normalize(mat3(modelMatrix) * objectNormal), lamps));')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uPelita;\nvarying float vLamps;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${LAMP_TINT} * (vLamps * uPelita);`)
  }
  m.customProgramCacheKey = () => 'lampu-kedai'
}
