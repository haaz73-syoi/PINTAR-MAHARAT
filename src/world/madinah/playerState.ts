import * as THREE from 'three'
import { SPAWN } from './layout'

/** The traveller's model (Hamzah v0 for every character until the four real models exist). */
export const PLAYER_MODEL = '/models/watak/hamzah-v1.glb'

/** Where the player stands and faces, for the shadow camera and the minimap. */
export const playerPosition = new THREE.Vector3(SPAWN.x, 0, SPAWN.z)
export const playerHeading = { value: SPAWN.heading }
