import * as THREE from 'three'

/*
 * The traveller's riding pose, laid over whatever the idle clip does: legs astride the
 * saddle, feet hanging forward, hands held in front on the reins. Each listed bone is
 * aimed along a direction in the model's own frame (forward +z, left +x, up +y); bones
 * point along their local +y, as Blender exports them.
 */

type Aim = [string, THREE.Vector3]

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize()

const SIT: Aim[] = [
  ['thighL', v(0.62, -0.36, 0.7)],
  ['thighR', v(-0.62, -0.36, 0.7)],
  ['shinL', v(0.22, -0.96, 0.12)],
  ['shinR', v(-0.22, -0.96, 0.12)],
  ['footL', v(0.12, -0.3, 0.95)],
  ['footR', v(-0.12, -0.3, 0.95)],
  ['upperarmL', v(0.28, -0.82, 0.5)],
  ['upperarmR', v(-0.28, -0.82, 0.5)],
  ['forearmL', v(-0.18, -0.32, 0.93)],
  ['forearmR', v(0.18, -0.32, 0.93)],
  ['handL', v(-0.1, -0.45, 0.89)],
  ['handR', v(0.1, -0.45, 0.89)],
]

const Y = new THREE.Vector3(0, 1, 0)

export interface RiderPose {
  /** Blend the riding pose in (0 none … 1 fully seated). Call after the mixer update. */
  apply: (weight: number) => void
  /** Hips above the model's feet origin, in model units (before scaling). */
  hips: THREE.Vector3
  /** Between the hands, in world space (after apply). */
  hands: (out: THREE.Vector3) => THREE.Vector3
}

export function makeRiderPose(model: THREE.Object3D): RiderPose {
  model.updateMatrixWorld(true)
  const toModel = new THREE.Matrix4().copy(model.matrixWorld).invert()
  const m = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const scl = new THREE.Vector3()
  const modelQ = (o: THREE.Object3D, out: THREE.Quaternion) => {
    m.multiplyMatrices(toModel, o.matrixWorld).decompose(pos, out, scl)
    return out
  }
  const bones = SIT.map(([name, dir]) => {
    const bone = model.getObjectByName(name)
    const rest = bone ? modelQ(bone, new THREE.Quaternion()) : new THREE.Quaternion()
    const restDir = Y.clone().applyQuaternion(rest)
    // Desired model-space orientation: the rest orientation swung onto the new direction.
    const want = new THREE.Quaternion().setFromUnitVectors(restDir, dir).multiply(rest)
    // A clip may leave a bone untouched (no track for it), so the bone would keep the
    // riding pose after dismounting: remember the bind pose and what was last written.
    const bind = bone ? bone.quaternion.clone() : new THREE.Quaternion()
    return { bone, want, bind, last: new THREE.Quaternion(), wrote: false }
  })
  const hipsBone = model.getObjectByName('hips')
  const hips = new THREE.Vector3()
  if (hipsBone) hipsBone.getWorldPosition(hips).applyMatrix4(toModel)
  const handL = model.getObjectByName('handL')
  const handR = model.getObjectByName('handR')

  const parentQ = new THREE.Quaternion()
  const local = new THREE.Quaternion()
  const tmp = new THREE.Vector3()

  return {
    hips,
    apply(weight) {
      for (const b of bones) {
        if (b.wrote && b.bone && b.bone.quaternion.equals(b.last)) b.bone.quaternion.copy(b.bind)
        b.wrote = false
      }
      if (weight <= 0) return
      model.updateMatrixWorld(true)
      toModel.copy(model.matrixWorld).invert()
      for (const b of bones) {
        const { bone, want } = b
        if (!bone || !bone.parent) continue
        modelQ(bone.parent, parentQ)
        local.copy(parentQ).invert().multiply(want)
        bone.quaternion.slerp(local, weight)
        bone.updateMatrixWorld(true)
        b.last.copy(bone.quaternion)
        b.wrote = true
      }
    },
    hands(out) {
      if (!handL || !handR) return out.setFromMatrixPosition(model.matrixWorld)
      handL.getWorldPosition(out)
      handR.getWorldPosition(tmp)
      return out.add(tmp).multiplyScalar(0.5)
    },
  }
}
