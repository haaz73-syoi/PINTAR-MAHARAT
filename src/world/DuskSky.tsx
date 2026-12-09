import { useMemo } from 'react'
import * as THREE from 'three'
import { HORIZON_COLOR, MOON_DIRECTION, SUN_DIRECTION } from './atmosphere'


const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * p;
    gl_Position.z = gl_Position.w; // always behind everything
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGlow;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  varying vec3 vDir;

  float disc(vec3 dir, vec3 centre, float cosRadius) {
    return smoothstep(cosRadius - 0.00012, cosRadius + 0.00012, dot(dir, centre));
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;

    vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
    col = mix(col, uZenith, smoothstep(0.12, 0.7, h));

    float sun = max(dot(dir, uSunDir), 0.0);
    col += uGlow * (pow(sun, 6.0) * 0.55 + pow(sun, 90.0) * 1.2);
    col += vec3(1.6, 1.2, 0.8) * disc(dir, uSunDir, 0.99985);

    // A crescent: a disc with a slightly offset disc taken away. The lit
    // edge faces the sun, so the shadow disc is pushed away from it.
    vec3 awayFromSun = normalize(uMoonDir - uSunDir);
    vec3 shadowDir = normalize(uMoonDir + awayFromSun * 0.014);
    float crescent = disc(dir, uMoonDir, 0.99975) * (1.0 - disc(dir, shadowDir, 0.99975));
    col += vec3(1.5, 1.35, 1.05) * crescent;

    col = mix(col, uHorizon * 0.85, smoothstep(0.0, -0.08, h));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function DuskSky() {
  const uniforms = useMemo(
    () => ({
      uZenith: { value: new THREE.Color('#121a38') },
      uMid: { value: new THREE.Color('#4a3f66') },
      uHorizon: { value: new THREE.Color(HORIZON_COLOR) },
      uGlow: { value: new THREE.Color('#ffb070') },
      uSunDir: { value: SUN_DIRECTION },
      uMoonDir: { value: MOON_DIRECTION },
    }),
    [],
  )

  return (
    <mesh scale={900} renderOrder={-1}>
      <sphereGeometry args={[1, 48, 24]} />
      <shaderMaterial
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </mesh>
  )
}
