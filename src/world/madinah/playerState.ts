import * as THREE from 'three'
import { SPAWN } from './layout'

/** The traveller's model (Hamzah v0 for every character until the four real models exist). */
export const PLAYER_MODEL = '/models/watak/hamzah-v1.glb'

/** Where the player stands and faces, for the shadow camera and the minimap. */
export const playerPosition = new THREE.Vector3(SPAWN.x, 0, SPAWN.z)
export const playerHeading = { value: SPAWN.heading }

/** Which floor the player is on: 0 the ground, 1 upstairs in a two-storey house. */
export const playerLevel = { value: 0 }

/** Test builds: a fixed camera for screenshots (the player's camera then stays put). */
export const cameraOverride = { on: false }
