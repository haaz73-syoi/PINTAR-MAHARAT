import * as THREE from 'three'

/*
 * The coat, eyes and hair of the horse and the camels (their shapes and colours come from
 * tools/blender/haiwan). The coat has two parts:
 *  - the skin itself, always: fine hair strokes laid back and down along the body, in colour and relief;
 *  - shells, only near and on High: the skin drawn again a little farther out each time, holding only
 *    the hairs that are that long, so the outline is soft and the hair stands off the body.
 * The length of the hair is painted on the model (vertex colour alpha: 1 = 10 cm).
 */

export interface CoatTextures {
  /** R = height of the hair strokes, G = coarser strokes, B = broad patches; strokes run along V. */
  hair: THREE.Texture
  /** One dot for each hair, its brightness is how tall it stands. */
  dots: THREE.Texture
  /** Four locks of hair side by side, root at the top. */
  strands: THREE.Texture
}

/** Metres across one repeat of the hair picture and of the dots. */
const HAIR_SIZE = 0.21
/** The horse's coat is short and sleek: it needs no layers. */
const SHELLS = { Kuda: 0, Unta: 7 }
/** How fine the strokes are, how strongly they show in colour and in relief, and how the coat shines. */
const LOOK = {
  Kuda: { grain: 2.4, streak: 0.3, relief: 0.35, roughness: 0.5 },
  Unta: { grain: 1.15, streak: 0.75, relief: 0.8, roughness: 0.85 },
}

const VERTEX_HEAD = /* glsl */ `#include <common>
  uniform float uMetre;
  varying vec3 vCoat;
  varying vec3 vCoatN;
  varying float vHair;`

/** The hair lies back and down: on the sides along a slope, on the back and the legs straight along. */
const COAT_UV = /* glsl */ `
  // The plane the hair picture is laid on, with V along the hair.
  vec2 coatUv(vec3 p, vec3 n, float size) {
    vec3 a = abs(n);
    float edge = (fract(sin(dot(floor(p * 420.0), vec3(12.9, 78.2, 37.7))) * 43758.5) - 0.5) * 0.24;
    vec2 q;
    if (a.y > max(a.x, a.z) + edge) q = p.xz;
    else if (a.x + edge * 0.8 > a.z) {
      float legs = smoothstep(1.05, 0.8, p.y);
      vec2 along = normalize(mix(vec2(0.86, 0.5), vec2(0.05, 1.0), legs));
      q = vec2(dot(vec2(-p.z, p.y), vec2(along.y, -along.x)), dot(vec2(-p.z, p.y), along));
    } else q = p.xy;
    return q / size;
  }`

function patchCoat(m: THREE.MeshStandardMaterial, tex: CoatTextures, metre: number, layer: number) {
  const look = LOOK[(m.userData.kind ?? m.name) as keyof typeof LOOK]
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tHair = { value: tex.hair }
    sh.uniforms.tDots = { value: tex.dots }
    sh.uniforms.uMetre = { value: metre }
    sh.uniforms.uLayer = { value: layer }
    sh.uniforms.uGrain = { value: look.grain }
    sh.uniforms.uStreak = { value: look.streak }
    sh.uniforms.uRelief = { value: look.relief }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', VERTEX_HEAD + (layer > 0 ? '\nuniform float uLayer;' : ''))
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCoat = position * uMetre;
        vCoatN = normal;
        vHair = color.a * 0.1;
        ${layer > 0 ? '// each shell stands farther out and hangs a little\n        transformed += (normal * vHair * uLayer + vec3(0.0, -0.55, -0.3) * vHair * uLayer * uLayer) / uMetre;' : ''}`,
      )
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D tHair;
        uniform sampler2D tDots;
        uniform float uLayer;
        uniform float uGrain;
        uniform float uStreak;
        uniform float uRelief;
        varying vec3 vCoat;
        varying vec3 vCoatN;
        varying float vHair;
        ${COAT_UV}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 huv = coatUv(vCoat, normalize(vCoatN), ${HAIR_SIZE} / uGrain);
        float covered = smoothstep(0.0008, 0.004, vHair);
        vec3 hair = texture2D(tHair, huv).rgb;
        ${
          layer > 0
            ? `if (vHair < 0.002) discard;
        // hairs lean along the coat as they rise
        float tall = texture2D(tDots, huv * vec2(1.0, 0.55) + vec2(0.0, uLayer * 0.02)).r * mix(0.75, 1.2, hair.g);
        if (tall < uLayer * 0.86 + 0.08) discard;
        diffuseColor.rgb *= mix(0.78, 1.18, uLayer) * mix(0.84, 1.16, hair.g);`
            : `diffuseColor.rgb *= 1.0 + covered * uStreak * ((hair.r - 0.5) * 0.36 + (hair.g - 0.5) * 0.3 + (hair.b - 0.5) * 0.34);`
        }`,
      )
    if (layer === 0)
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Relief of the strokes (as a bump map does it, but laid on the body at rest, so it moves with the skin).
          vec2 dx = dFdx(huv), dy = dFdy(huv);
          float k = covered * uRelief * 0.0026 * (1.0 - smoothstep(0.02, 0.09, length(dx) + length(dy)));
          float h0 = hair.r;
          vec2 dh = vec2(texture2D(tHair, huv + dx).r - h0, texture2D(tHair, huv + dy).r - h0) * k;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }`,
      )
    // Light caught by the tips of the hair along the outline.
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `outgoingLight += reflectedLight.directDiffuse * covered * 0.35 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      #include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => (layer > 0 ? 'coat-shell' : 'coat-skin')
}

/** Metres for one unit of the stored mesh (the files keep positions as small whole numbers). */
function metreOf(mesh: THREE.SkinnedMesh) {
  return new THREE.Vector3().setFromMatrixColumn(mesh.skeleton.boneInverses[0], 0).length()
}

/** What moves one animal's hair: seconds, how fast it goes (0 standing … 1 full gallop), its stride (radians). */
export interface HairMotion {
  uTime: { value: number }
  uFlow: { value: number }
  uBeat: { value: number }
}

/**
 * Mane, forelock, beard and tail. Each strand carries in its vertex alpha how far along it a point lies
 * (metres / 1.5). The shader walks down the strand from the root, bending its direction bit by bit, so
 * hair keeps its length and falls in a curve instead of being pushed sideways like a board. Standing, a
 * light breeze runs through it; at speed it streams back, dips under its own weight and rolls in waves.
 */
function hairMaterial(from: THREE.MeshStandardMaterial, tex: CoatTextures, metre: number, motion: HairMotion) {
  // Black hair (Barq) shines warm in the sun; it does not mirror the blue of the sky as pale hair may.
  const black = from.name.startsWith('Barq')
  const m = new THREE.MeshStandardMaterial({
    name: from.name,
    vertexColors: true,
    map: tex.strands,
    alphaTest: 0.4,
    // The camels' fine tips fade over the screen's samples. Not the horses' full manes and tails: half-covered
    // tips lying over one another speckle white hair, and let the page's blue through black hair.
    alphaToCoverage: from.name.startsWith('Unta'),
    side: THREE.DoubleSide,
    roughness: 0.6,
  })
  const uMask = (m.userData.mask = { value: 0 })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, motion, { uMetre: { value: metre }, uMask })
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime, uFlow, uBeat, uMetre, uMask;\nvarying vec3 vMass;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.a = 1.0;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (uMask > 0.5) {
          vec4 nearer = projectionMatrix * (mvPosition + vec4(0.0, 0.0, 0.05, 0.0));
          gl_Position.z = nearer.z / nearer.w * gl_Position.w;
        }`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          float along = color.a * 1.5;
          vec3 p = position * uMetre;
          float tail = smoothstep(-0.35, -0.6, p.z);
          float outward = clamp(p.x * 14.0, -1.0, 1.0) * (1.0 - tail);
          // By the saddle the mane is short and lies close, clear of the rider's hands.
          float free = mix(smoothstep(0.35, 0.75, p.z), 1.0, tail);
          // Neighbouring locks move almost together, so the hair rolls as one mass.
          float lock = p.z * 2.2 + p.x * 3.0;
          float pace = uTime * mix(1.5, 7.5, uFlow);
          float curl = mix(11.0, 7.0, tail);
          float ds = along / 7.0;
          vec3 shift = vec3(0.0);
          for (int i = 0; i < 7; i++) {
            float u = (float(i) + 0.5) * ds;
            float loose = smoothstep(0.0, 0.3, u);
            // Blown back near the root, then drooping towards the tip.
            float back = uFlow * free * loose * mix(1.25, 0.8 - 0.62 * u, tail);
            back += loose * free * mix(0.07, 0.42, uFlow) * sin(lock + u * curl - pace);
            back += loose * 0.16 * uFlow * sin(uBeat - u * 3.0);
            float side = loose * mix(0.05, 0.2, uFlow) * sin(lock * 1.4 + u * curl * 0.7 - pace * 0.63);
            side = mix(outward * (abs(side) + 0.22 * uFlow * loose), side, tail);
            shift += (vec3(sin(side), -cos(back) * cos(side), -sin(back) * cos(side)) + vec3(0.0, 1.0, 0.0)) * ds;
          }
          transformed += shift / uMetre;
          // Which way the whole head of hair faces here: out to its side and up, back for the tail.
          vMass = normalMatrix * normalize(vec3(clamp(p.x * mix(9.0, 5.0, tail), -1.0, 1.0), 0.75, -0.3 * tail));
        }`,
      )
    sh.fragmentShader = sh.fragmentShader
      // Strands next to each other differ in brightness, so the waves can be read from afar.
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= smoothstep(0.45, 1.0, sampledDiffuseColor.r) * 0.34 + 0.76;')
      // Lit as one smooth head of hair: strips turned every which way would each catch the sun alone and glitter.
      .replace('#include <common>', '#include <common>\nuniform float uMask;\nvarying vec3 vMass;')
      .replace('#include <alphatest_fragment>', `if (uMask < 0.5) {
        #include <alphatest_fragment>
        } else if (max(texture2D(map, vMapUv).a, texture2D(map, vMapUv, 3.0).a) < 0.3) discard;`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\nif (uMask > 0.5) gl_FragColor = vec4(1.0);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(vMass);')
      // The gloss of clean hair: a bright band across the strands, where they bend towards the light.
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          vec3 strand = normalize(dFdx(vViewPosition) * dFdy(vMapUv.x) - dFdy(vViewPosition) * dFdx(vMapUv.x) + 1e-9);
          vec3 light = normalize((viewMatrix * vec4(0.3, 1.0, 0.2, 0.0)).xyz);
          #if NUM_DIR_LIGHTS > 0
            light = directionalLights[0].direction;
          #endif
          // One broad, soft band over the whole mane: follow the general fall of the hair as much as each strand.
          vec3 fall = normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz);
          strand = normalize(strand * (dot(strand, fall) < 0.0 ? -1.0 : 1.0) + fall);
          float bend = dot(strand, normalize(light + normalize(vViewPosition))) + (sampledDiffuseColor.r - 0.88) * 0.5;
          float gloss = pow(max(0.0, 1.0 - bend * bend), 14.0) * 0.42 + pow(max(0.0, 1.0 - bend * bend), 4.0) * 0.08;
          // White hair lets light through: its shaded side stays bright.
          reflectedLight.indirectDiffuse *= 1.25;
          ${black ? 'reflectedLight.indirectDiffuse = dot(reflectedLight.indirectDiffuse, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.12, 0.96, 0.84); reflectedLight.indirectSpecular = vec3(dot(reflectedLight.indirectSpecular, vec3(0.05))); reflectedLight.directSpecular = dot(reflectedLight.directSpecular, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.4, 0.33, 0.28); reflectedLight.directDiffuse = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.12, 0.96, 0.84);' : ''}
          vec3 lit = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse * 0.4) / max(diffuseColor.rgb, vec3(0.05));
          ${black ? 'lit = dot(lit, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.0, 0.8, 0.64);' : ''}
          reflectedLight.directSpecular += lit * gloss;
        }`,
      )
  }
  m.customProgramCacheKey = () => (black ? 'animal-hair-black' : 'animal-hair')
  return m
}

const ready = new WeakSet<THREE.Material>()
const shellCache = new Map<THREE.Material, THREE.MeshStandardMaterial[]>()

/**
 * Gives a freshly cloned animal its coat, eyes and hair. Returns the shells (shortest hair first, hidden until
 * wanted) and what moves its mane and tail.
 */
export function dress(root: THREE.Object3D, tex: CoatTextures): { shells: THREE.Object3D[]; hair: HairMotion } {
  const hair: HairMotion = { uTime: { value: 0 }, uFlow: { value: 0 }, uBeat: { value: 0 } }
  const shells: THREE.Object3D[] = []
  const meshes: THREE.SkinnedMesh[] = []
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh)
  })
  for (const mesh of meshes) {
    const m = mesh.material as THREE.MeshStandardMaterial
    const coat = m.name === 'Kuda' || m.name === 'Unta'
    if (!ready.has(m)) {
      ready.add(m)
      if (coat && mesh.name.includes('Badan')) {
        patchCoat(m, tex, metreOf(mesh), 0)
        m.roughness = LOOK[m.name as keyof typeof LOOK].roughness
      }
      m.needsUpdate = true
    }
    if (m.name.endsWith('_Rambut')) {
      mesh.material = hairMaterial(m, tex, metreOf(mesh), hair)
      // The screen-space shade (Effects.tsx) reads the gaps between strands as holes and speckles the hair.
      // N8AO draws exempt meshes once more to learn where they are (the only pass that keeps old depth);
      // there the hair is drawn a little nearer and with its gaps closed, so that no hole is left in it.
      mesh.userData.cannotReceiveAO = true
      const mask = (mesh.material as THREE.Material).userData.mask as { value: number }
      mesh.onBeforeRender = (gl) => void (mask.value = gl.autoClearDepth ? 0 : 1)
    }
    if (!coat || !mesh.name.includes('Badan')) continue
    let layers = shellCache.get(m)
    if (!layers) {
      const count = SHELLS[m.name as keyof typeof SHELLS]
      layers = Array.from({ length: count }, (_, i) => {
        const s = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, name: 'bulu', userData: { kind: m.name } })
        patchCoat(s, tex, metreOf(mesh), (i + 1) / count)
        return s
      })
      shellCache.set(m, layers)
    }
    for (const material of layers) {
      const shell = new THREE.SkinnedMesh(mesh.geometry, material)
      shell.bind(mesh.skeleton, mesh.bindMatrix)
      shell.position.copy(mesh.position)
      shell.quaternion.copy(mesh.quaternion)
      shell.scale.copy(mesh.scale)
      shell.boundingSphere = mesh.boundingSphere
      shell.receiveShadow = true
      shell.visible = false
      mesh.parent!.add(shell)
      shells.push(shell)
    }
  }
  return { shells, hair }
}
