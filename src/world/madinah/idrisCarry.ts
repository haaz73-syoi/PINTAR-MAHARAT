import { Object3D, Quaternion, Vector3 } from 'three'

/** Hold the weight away from the satchel and hem. The upper body still turns with each step.
 * Capture the targets in parent space once, while the new Idris is in his T pose. */
export function makeIdrisCarry(model: Object3D) {
  const targets: { bone: Object3D; start: Quaternion; goal: Quaternion }[] = []
  const arm = model.getObjectByName('upperarmR')
  if (!arm?.parent) return null
  const base = model.getWorldQuaternion(new Quaternion()).invert()
  let parent = arm.parent.getWorldQuaternion(new Quaternion()).premultiply(base)
  for (const [name, dir] of [
    ['upperarmR', new Vector3(-0.65, -0.74, 0.18)],
    ['forearmR', new Vector3(-0.42, -0.52, 0.75)],
    ['handR', new Vector3(-0.05, -0.88, 0.47)],
  ] as const) {
    const bone = model.getObjectByName(name)
    if (!bone) return null
    const bind = bone.getWorldQuaternion(new Quaternion()).premultiply(base)
    const aim = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0).applyQuaternion(bind), dir.normalize()).multiply(bind)
    targets.push({ bone, start: new Quaternion(), goal: parent.invert().multiply(aim) })
    parent = aim
  }
  // Use the same curl as the sprint. Avoid leaving a closed fist when the jar is put down.
  for (const name of ['jari1R', 'jari2R', 'jari3R', 'ibu1R', 'ibu2R']) {
    const bone = model.getObjectByName(name)
    if (bone?.userData.genggam) targets.push({ bone, start: new Quaternion(), goal: new Quaternion().fromArray(bone.userData.genggam) })
  }
  let mix = 0
  return {
    undo() {
      if (mix) for (const t of targets) t.bone.quaternion.copy(t.start)
    },
    apply(held: boolean, dt: number) {
      mix += ((held ? 1 : 0) - mix) * (1 - Math.exp(-dt * 18))
      if (mix < 0.001) mix = 0
      if (!mix) return
      for (const t of targets) {
        t.start.copy(t.bone.quaternion)
        t.bone.quaternion.slerp(t.goal, mix)
      }
    },
  }
}
