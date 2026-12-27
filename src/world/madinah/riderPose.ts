import * as THREE from 'three'

/*
 * The traveller's poses for getting on, riding and getting off, laid over whatever the idle
 * clip does. Each listed bone is aimed along a direction in the model's own frame (forward +z,
 * left +x, up +y); bones point along their local +y, as Blender exports them. The spine and
 * chest are given as a lean instead: radians forward from their rest direction, in the model's
 * frame (so the chest's lean includes the spine's).
 *
 * Getting on a horse, as a rider does it (from the animal's left; mirrored on its right):
 *   stirrup: facing the saddle, left foot raised into the stirrup, hands on the saddle;
 *   stand:   standing up in that stirrup, both legs straight, leaning over the saddle;
 *   swing:   the right leg swung back and up over the animal's rump;
 *   sit:     astride the saddle, feet hanging forward, hands on the reins.
 */

export type PoseName = 'stirrup' | 'stand' | 'swing' | 'sit' | 'bend'

type Aim = THREE.Vector3 | number

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize()

/** Parents before children, so each bone is aimed after the one it hangs from. */
const BONES = [
  'spine',
  'chest',
  'thighL',
  'thighR',
  'shinL',
  'shinR',
  'footL',
  'footR',
  'upperarmL',
  'upperarmR',
  'forearmL',
  'forearmR',
  'handL',
  'handR',
] as const
type Bone = (typeof BONES)[number]

const POSES: Record<PoseName, Record<Bone, Aim>> = {
  stirrup: {
    spine: 0.15,
    chest: 0.25,
    thighL: v(0.15, 0.2, 0.97),
    shinL: v(0.05, -0.9, 0.42),
    footL: v(0.05, -0.25, 0.97),
    thighR: v(-0.06, -1, 0.05),
    shinR: v(-0.02, -1, 0.08),
    footR: v(0, -0.3, 0.95),
    upperarmL: v(0.2, 0.3, 0.93),
    forearmL: v(0.05, 0.55, 0.83),
    handL: v(0, 0.2, 0.98),
    upperarmR: v(-0.2, 0.3, 0.93),
    forearmR: v(-0.05, 0.55, 0.83),
    handR: v(0, 0.2, 0.98),
  },
  stand: {
    spine: 0.35,
    chest: 0.6,
    thighL: v(0.04, -1, 0.12),
    shinL: v(0.02, -1, -0.05),
    footL: v(0, -0.3, 0.95),
    thighR: v(-0.08, -1, -0.05),
    shinR: v(-0.04, -1, -0.1),
    footR: v(0, -0.5, 0.85),
    upperarmL: v(0.25, -0.35, 0.9),
    forearmL: v(0.05, -0.75, 0.66),
    handL: v(0, -0.8, 0.6),
    upperarmR: v(-0.25, -0.35, 0.9),
    forearmR: v(-0.05, -0.75, 0.66),
    handR: v(0, -0.8, 0.6),
  },
  swing: {
    spine: 0.5,
    chest: 0.9,
    thighL: v(0.05, -1, 0.1),
    shinL: v(0, -1, -0.05),
    footL: v(0, -0.3, 0.95),
    // Swung back and up over the animal's rump, the knee a little bent.
    thighR: v(-0.83, 0.5, -0.26),
    shinR: v(-0.8, 0.15, -0.55),
    footR: v(-0.2, -0.6, 0.75),
    upperarmL: v(0.2, -0.55, 0.8),
    forearmL: v(0.05, -0.8, 0.6),
    handL: v(0, -0.8, 0.6),
    upperarmR: v(-0.2, -0.55, 0.8),
    forearmR: v(-0.05, -0.8, 0.6),
    handR: v(0, -0.8, 0.6),
  },
  sit: {
    spine: 0,
    chest: 0,
    thighL: v(0.62, -0.36, 0.7),
    thighR: v(-0.62, -0.36, 0.7),
    shinL: v(0.22, -0.96, 0.12),
    shinR: v(-0.22, -0.96, 0.12),
    footL: v(0.12, -0.3, 0.95),
    footR: v(-0.12, -0.3, 0.95),
    upperarmL: v(0.28, -0.82, 0.5),
    upperarmR: v(-0.28, -0.82, 0.5),
    forearmL: v(-0.18, -0.32, 0.93),
    forearmR: v(0.18, -0.32, 0.93),
    handL: v(-0.1, -0.45, 0.89),
    handR: v(0.1, -0.45, 0.89),
  },
  // Not riding: bending down to the feet, to take the shoes off or put them on (shoes.ts).
  bend: {
    spine: 0.75,
    chest: 1.3,
    thighL: v(0.05, -1, 0.12),
    thighR: v(-0.05, -1, 0.12),
    shinL: v(0.03, -1, -0.1),
    shinR: v(-0.03, -1, -0.1),
    footL: v(0.1, -0.35, 0.93),
    footR: v(-0.1, -0.35, 0.93),
    upperarmL: v(0.12, -0.95, 0.3),
    upperarmR: v(-0.12, -0.95, 0.3),
    forearmL: v(-0.05, -1, 0.12),
    forearmR: v(0.05, -1, 0.12),
    handL: v(-0.05, -1, 0.1),
    handR: v(0.05, -1, 0.1),
  },
}


/** The same pose from the other side: left and right swapped, x reversed. */
function mirrored(pose: Record<Bone, Aim>): Record<Bone, Aim> {
  const out = {} as Record<Bone, Aim>
  for (const name of BONES) {
    const other = (name.endsWith('L') ? name.slice(0, -1) + 'R' : name.endsWith('R') ? name.slice(0, -1) + 'L' : name) as Bone
    const aim = pose[other]
    out[name] = typeof aim === 'number' ? aim : new THREE.Vector3(-aim.x, aim.y, aim.z)
  }
  return out
}

const Y = new THREE.Vector3(0, 1, 0)
const X = new THREE.Vector3(1, 0, 0)
const Z = new THREE.Vector3(0, 0, 1)

export interface RiderPose {
  /** In the saddle: how far the back leans forward and to the left of the seat (radians), set each frame. */
  give: { lean: number; side: number }
  /**
   * Blend from pose a to pose b (t 0..1) over the animation; with a null, b is blended in by t
   * from the animated pose. mirror: getting on from the animal's right. Call after the mixer update.
   */
  applyMix: (a: PoseName | null, b: PoseName | null, t: number, mirror: boolean) => void
  /** Hips above the model's feet origin, in model units (before scaling). */
  hips: THREE.Vector3
  /** Between the hands, in world space (after a pose is applied). */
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
  const lean = new THREE.Quaternion()
  const bones = BONES.map((name) => {
    const bone = model.getObjectByName(name)
    const rest = bone ? modelQ(bone, new THREE.Quaternion()) : new THREE.Quaternion()
    const restDir = Y.clone().applyQuaternion(rest)
    // Desired model-space orientation for each pose (and its mirror): the rest orientation
    // swung onto the new direction, or tipped forward by the lean.
    const wantFor = (aim: Aim) =>
      typeof aim === 'number'
        ? lean.setFromAxisAngle(X, aim).clone().multiply(rest)
        : new THREE.Quaternion().setFromUnitVectors(restDir, aim).multiply(rest)
    const want = {} as Record<PoseName, [THREE.Quaternion, THREE.Quaternion]>
    for (const p of Object.keys(POSES) as PoseName[]) want[p] = [wantFor(POSES[p][name]), wantFor(mirrored(POSES[p])[name])]
    // A clip may leave a bone untouched (no track for it), so the bone would keep the
    // pose after dismounting: remember the bind pose and what was last written.
    const bind = bone ? bone.quaternion.clone() : new THREE.Quaternion()
    return { bone, want, bind, back: name === 'spine' ? 0.55 : name === 'chest' ? 1 : 0, last: new THREE.Quaternion(), wrote: false }
  })
  const hipsBone = model.getObjectByName('hips')
  const hips = new THREE.Vector3()
  if (hipsBone) hipsBone.getWorldPosition(hips).applyMatrix4(toModel)
  const handL = model.getObjectByName('handL')
  const handR = model.getObjectByName('handR')

  const parentQ = new THREE.Quaternion()
  const local = new THREE.Quaternion()
  const goal = new THREE.Quaternion()
  const tmp = new THREE.Vector3()

  const give = { lean: 0, side: 0 }
  const tip = new THREE.Quaternion()
  const lay = new THREE.Quaternion()

  return {
    give,
    hips,
    applyMix(a, b, t, mirror) {
      for (const bn of bones) {
        if (bn.wrote && bn.bone && bn.bone.quaternion.equals(bn.last)) bn.bone.quaternion.copy(bn.bind)
        bn.wrote = false
      }
      // Blending out to the animation (b null) is a blend in of a by 1 - t.
      if (b === null) {
        if (a === null) return
        ;[a, b, t] = [null, a, 1 - t]
      }
      const weight = a === null ? t : 1
      if (weight <= 0) return
      const side = mirror ? 1 : 0
      model.updateMatrixWorld(true)
      toModel.copy(model.matrixWorld).invert()
      for (const bn of bones) {
        const { bone } = bn
        if (!bone || !bone.parent) continue
        if (a === null) goal.copy(bn.want[b][side])
        else goal.slerpQuaternions(bn.want[a][side], bn.want[b][side], t)
        if (bn.back && (a === 'sit' || b === 'sit')) {
          const share = bn.back * (b === 'sit' ? (a === null ? 1 : t) : 1 - t)
          goal.premultiply(tip.setFromAxisAngle(X, give.lean * share)).premultiply(lay.setFromAxisAngle(Z, -give.side * share))
        }
        modelQ(bone.parent, parentQ)
        local.copy(parentQ).invert().multiply(goal)
        bone.quaternion.slerp(local, weight)
        bone.updateMatrixWorld(true)
        bn.last.copy(bone.quaternion)
        bn.wrote = true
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
