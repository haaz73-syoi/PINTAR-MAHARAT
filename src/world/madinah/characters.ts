import type { HeroId } from '../../firebase/heroes'

/**
 * Each character's model and size. All four share Hamzah's skeleton and clips (Idle, Walk,
 * Run and the riding poses); only the body, face and clothes differ. The models are about
 * 2 m tall, so `scale` sets the real height: Hamzah 1.64 m, Idris 1.38, Umar 1.76, Asiah 1.5.
 */
export const CHARACTERS: Record<HeroId, { url: string; scale: number }> = {
  hamzah: { url: '/models/watak/hamzah-v1.glb', scale: 0.82 },
  idris: { url: '/models/watak/idris-v1.glb', scale: 0.69 },
  umar: { url: '/models/watak/umar-v1.glb', scale: 0.88 },
  asiah: { url: '/models/watak/asiah-v1.glb', scale: 0.75 },
}
