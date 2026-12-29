/*
 * Bab 1 values read and written every frame (no React re-render): energy while running and
 * whether the traveller carries something heavy. The store (store.ts) saves them now and then.
 */
export const live = {
  /** Bab 1 is loaded for this character (otherwise running costs nothing). */
  active: false,
  energy: 100,
  /** Energy ran out and has not come back enough yet: walking only (state.ts, outOfBreath). */
  tired: false,
  /** A full water container or a sack: running is a little slower. */
  heavy: false,
  /** When (performance.now) the traveller last tried to run with no energy left: the HUD says why. */
  tiredAt: 0,
  /** The seller who has just sold something: thanks the customer (layan.ts), which clears it. */
  soldBy: null as string | null,
}

/** Running speed with a heavy load, as a share of the normal run. */
export const HEAVY_RUN = 0.72
