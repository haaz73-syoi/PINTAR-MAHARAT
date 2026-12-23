import * as THREE from 'three'

/*
 * Rock for the mountains and hills. The colours are the owner's (kept in the vertices); the stone
 * itself is laid by world position from three sides, so slopes never show stretched pictures: a
 * fine grain close by and large blocks and ledges that still read from the town. Poly Haven, CC0
 * (public/textures/madinah/SUMBER.md).
 */
const DIR = '/textures/madinah/'
export const ROCK_TEX = { diff: `${DIR}batu_diff.webp`, fine: `${DIR}batu_nrm.webp`, blocks: `${DIR}batu_besar_nrm.webp` }
export type RockTex = Record<keyof typeof ROCK_TEX, THREE.Texture>

export function rockMaterial(tex: RockTex, low: boolean) {
  for (const t of Object.values(tex)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = low ? 2 : 8
    t.needsUpdate = true
  }
  tex.diff.colorSpace = THREE.SRGBColorSpace
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, vertexColors: true })
  m.defines = { ...m.defines, ...(low ? {} : { ROCK_HD: 1 }) }
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tRock = { value: tex.diff }
    sh.uniforms.tFine = { value: tex.fine }
    sh.uniforms.tBlocks = { value: tex.blocks }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRockAt;\nvarying vec3 vRockUp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRockAt = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvRockUp = normalize(mat3(modelMatrix) * objectNormal);')
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRockAt;
        varying vec3 vRockUp;
        uniform sampler2D tRock;
        uniform sampler2D tFine;
        uniform sampler2D tBlocks;
        vec3 rockSides;
        vec3 rockColour(float metres) {
          vec3 p = vRockAt / metres;
          return texture2D(tRock, p.zy).rgb * rockSides.x + texture2D(tRock, p.xz).rgb * rockSides.y + texture2D(tRock, p.xy).rgb * rockSides.z;
        }
        // The pictures' bumps, bent round the slope (world space).
        vec3 rockBump(sampler2D t, float metres, float strength) {
          vec3 p = vRockAt / metres;
          vec2 x = texture2D(t, p.zy).xy * 2.0 - 1.0;
          vec2 y = texture2D(t, p.xz).xy * 2.0 - 1.0;
          vec2 z = texture2D(t, p.xy).xy * 2.0 - 1.0;
          return (vec3(0.0, x.y, x.x) * rockSides.x + vec3(y.x, 0.0, y.y) * rockSides.y + vec3(z.x, z.y, 0.0) * rockSides.z) * strength;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        rockSides = pow(abs(normalize(vRockUp)), vec3(4.0));
        rockSides /= rockSides.x + rockSides.y + rockSides.z;
        float rockFar = length(vViewPosition);
        const vec3 rockMean = vec3(0.1205, 0.0587, 0.0274);
        vec3 grain = rockColour(43.0) / rockMean;
        float near = 1.0 - smoothstep(120.0, 420.0, rockFar);
        // The fine pictures are only read where they can be seen (they fade out first, so no edge shows).
        if (near > 0.0) grain *= mix(vec3(1.0), rockColour(4.6) / rockMean, near);
        // Its light and dark, with only a hint of its own colour: the mountain's colours are the owner's.
        float tone = dot(grain, vec3(0.45, 0.35, 0.2));
        diffuseColor.rgb *= mix(vec3(tone), grain, 0.3) * 0.92 + 0.08;
        // Dust and sand gather where it is flat.
        float flat_ = smoothstep(0.86, 0.985, normalize(vRockUp).y + (tone - 1.0) * 0.06);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.43, 0.29, 0.17) * (0.72 + 0.28 * tone), flat_ * 0.55);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec3 bump = rockBump(tBlocks, 31.0, 1.15);
          #ifdef ROCK_HD
            if (near > 0.0) bump += rockBump(tBlocks, 9.0, 0.7 * near) + rockBump(tFine, 2.6, 0.9 * near);
          #endif
          normal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz);
        }`,
      )
  }
  m.customProgramCacheKey = () => `rock-${low}`
  return m
}
