import * as THREE from 'three'

/*
 * Weathered mud plaster for the outside of the houses (Poly Haven clay, CC0; see
 * public/textures/madinah/SUMBER.md), wrapped round each house in metres (adobe.ts), so it never
 * stretches and runs on round the corners. The house's own colour comes from the vertices. Over it, as on real mud walls:
 * bricks showing where the coat has fallen (low down and at the crest), streaks washed down by
 * rain from the parapet, and pale dust blown against the foot of the wall.
 */
export const MUD_TEX = {
  mud: '/textures/madinah/dinding_lumpur_nrm.webp',
  brick: '/textures/madinah/dinding_bata_nrm.webp',
}

/** Exported for the houses of the other cities (src/world/kota/bahan.ts). */
export const MUD_HEAD = /* glsl */ `
uniform sampler2D tMud;
uniform sampler2D tBrick;
varying vec2 vLay;
// Height over the street, how far below the top of its wall, and the broad unevenness of the place.
varying vec3 vMud;
vec2 mudPush;
`

export const MUD_COLOR = /* glsl */ `
  float high = vMud.x;
  float below = vMud.y;
  float broad = vMud.z;
  vec3 coat = texture2D(tMud, vLay / 2.3).rgb;
  vec3 tone = diffuseColor.rgb;
  tone *= mix(0.80, 1.16, coat.b) * mix(0.80, 1.18, broad);
  mudPush = (coat.rg * 2.0 - 1.0) * 1.15;

  float foot = 1.0 - smoothstep(0.1, 1.15, high);
  float crest = 1.0 - smoothstep(0.05, 0.6, below);
  #ifdef MUD_HD
    float patchy = texture2D(tMud, vLay / 5.3 + 0.61).b;
    tone *= mix(0.9, 1.08, patchy);
    // Where the coat has fallen off: at the foot, along the crest, seldom between.
    float bare = broad * 0.4 + patchy * 0.6 + coat.b * 0.12 + foot * 0.17 + crest * 0.1;
    float fallen = smoothstep(0.775, 0.81, bare);
    vec3 brick = texture2D(tBrick, vLay / 2.1).rgb;
    tone = mix(tone, diffuseColor.rgb * vec3(0.80, 0.70, 0.58) * mix(0.28, 1.12, smoothstep(0.25, 0.85, brick.b)), fallen);
    mudPush = mix(mudPush, (brick.rg * 2.0 - 1.0) * 1.25, fallen);
    // Rain runs from the parapet down the wall in streaks.
    float streak = texture2D(tMud, vLay * vec2(1.0 / 4.3, 1.0 / 45.0) + 0.3).b;
    float washed = smoothstep(0.53, 0.74, streak) * (1.0 - smoothstep(0.2, 1.9, below + (broad - 0.5) * 2.0));
    tone *= mix(vec3(1.0), vec3(0.76, 0.71, 0.65), washed * 0.55);
  #else
    float patchy = coat.b;
  #endif
  // Bleached by the sun on top; splashed and damp near the ground, then dust the colour of the street.
  tone *= 1.0 + 0.08 * crest;
  tone *= mix(0.80, 1.0, smoothstep(0.05, 0.75, high + (patchy - 0.5) * 0.7));
  float dust = 1.0 - smoothstep(0.02, 0.5, high + (coat.b - 0.5) * 0.25 + (patchy - 0.5) * 0.45);
  diffuseColor.rgb = mix(tone, vec3(0.56, 0.41, 0.25) * mix(0.85, 1.1, coat.b), dust * 0.9);
`

export function mudMaterial(pictures: Record<string, THREE.Texture>, low: boolean) {
  // Each quality has its own sharpness; only the one in use reaches the graphics card.
  const sharp = (picture: THREE.Texture) => {
    const t = picture.clone()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = low ? 4 : 8
    t.needsUpdate = true
    return t
  }
  const tex = { mud: sharp(pictures.mud), brick: sharp(pictures.brick) }
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, vertexColors: true })
  m.defines = { ...m.defines, ...(low ? {} : { MUD_HD: '' }) }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tMud = { value: tex.mud }
    sh.uniforms.tBrick = { value: tex.brick }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 mud;\nvarying vec2 vLay;\nvarying vec3 vMud;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLay = uv;\nvMud = vec3((modelMatrix * vec4(transformed, 1.0)).y, mud);')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${MUD_HEAD}`)
      // After the vertex colour, which is the house's own.
      .replace('#include <color_fragment>', `#include <color_fragment>\n${MUD_COLOR}`)
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef MUD_HD
          // Along the wall and up it, as the picture was wrapped.
          vec3 mudUp = viewMatrix[1].xyz;
          vec3 mudAlong = normalize(cross(mudUp, normal) + viewMatrix[0].xyz * 0.01);
          normal = normalize(normal + mudAlong * mudPush.x + cross(normal, mudAlong) * mudPush.y);
        #endif`,
      )
  }
  m.customProgramCacheKey = () => `mud-${low ? 'low' : 'hd'}`
  return m
}
