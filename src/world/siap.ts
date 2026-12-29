import * as THREE from 'three'

/*
 * Made ready before it is seen. The first drawing of a model otherwise sends all its pictures to the
 * graphics card and builds its shaders within one frame, and the walk stops for as long as that takes.
 */

/** Milliseconds of one frame that may go to sending pictures. */
const SEDIKIT = 4

function pictures(gl: THREE.WebGLRenderer, root: THREE.Object3D) {
  const found = new Set<THREE.Texture>()
  root.traverse((o) => {
    const material = (o as THREE.Mesh).material
    if (!material) return
    for (const m of [material].flat()) {
      // (Pictures given to a shader by hand are known once it has been asked for.)
      const own = (gl.properties.get(m) as { uniforms?: Record<string, THREE.IUniform> }).uniforms ?? {}
      for (const v of [...Object.values(m), ...Object.values(own).map((u) => u?.value)])
        if (v instanceof THREE.Texture && !v.isRenderTargetTexture && !(v as THREE.DataTexture).isDataTexture && v.image) found.add(v)
    }
  })
  return found
}

const frame = () => new Promise<void>((go) => requestAnimationFrame(() => go()))

/** Sends the pictures of everything under `root`, a little in each frame. */
export async function hantarGambar(gl: THREE.WebGLRenderer, root: THREE.Object3D, live: () => boolean, each = SEDIKIT) {
  let from = performance.now()
  for (const t of pictures(gl, root)) {
    if (!live()) return
    gl.initTexture(t)
    if (performance.now() - from < each) continue
    await frame()
    from = performance.now()
  }
}

let effects: THREE.WebGLRenderTarget | undefined
/**
 * Asks for the shaders of everything under `root` without waiting for them in the frame. With effects
 * (High) the world is drawn into a picture first, and the shaders for that are other ones.
 */
export function mintaShader(gl: THREE.WebGLRenderer, root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, low: boolean) {
  if (low) return gl.compileAsync(root, camera, scene)
  effects ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  const before = gl.getRenderTarget()
  gl.setRenderTarget(effects)
  const wait = gl.compileAsync(root, camera, scene)
  gl.setRenderTarget(before)
  return wait
}

/** Pictures and shaders of a part that is about to join the world (it stays hidden meanwhile). */
export async function siapkan(gl: THREE.WebGLRenderer, root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, low: boolean, live: () => boolean) {
  // A shader that is slow to build must not keep anything away for good.
  const shaders = mintaShader(gl, root, camera, scene, low).catch(() => undefined)
  await Promise.race([shaders, new Promise((go) => setTimeout(go, 4000))])
  await hantarGambar(gl, root, live)
}
