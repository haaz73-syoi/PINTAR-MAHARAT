import type { HeroId } from '../../firebase/heroes'

/**
 * Each character's model and size. All four share Hamzah's skeleton and clips (Idle, Walk,
 * Brisk, Jog, Run and the riding poses); only the body, face and clothes differ. The models are about
 * 2 m tall, so `scale` sets the real height: Hamzah 1.64 m, Idris 1.38, Umar 1.76, Asiah 1.5.
 * `feet`: the bare feet shown when the shoes are off, in place of the model below `cut` (m on the
 * 2 m model). Asiah's robe reaches the ground: her feet are never seen.
 */
export const CHARACTERS: Record<HeroId, { url: string; scale: number; feet?: { url: string; cut: number } }> = {
  hamzah: { url: '/models/watak/hamzah-v3.glb', scale: 0.82, feet: { url: '/models/watak/hamzah-kaki-v1.glb', cut: 0.184 } },
  idris: { url: '/models/watak/idris-v4.glb', scale: 0.69, feet: { url: '/models/watak/idris-kaki-v2.glb', cut: 0.192 } },
  umar: { url: '/models/watak/umar-v3.glb', scale: 0.88, feet: { url: '/models/watak/umar-kaki-v1.glb', cut: 0.149 } },
  asiah: { url: '/models/watak/asiah-v3.glb', scale: 0.75 },
}
