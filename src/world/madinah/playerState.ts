import * as THREE from 'three'
import { CHARACTERS } from './characters'
import { SPAWN } from './layout'
import { kini } from '../kota/kini'

/** Where the player stands and faces, for the shadow camera and the minimap. */
export const playerPosition = new THREE.Vector3(SPAWN.x, 0, SPAWN.z)
export const playerHeading = { value: SPAWN.heading }

/** Where a traveller arrives: at the gate of Madinah, or in the caravan ground of another city. */
export const arrival = () => kini.kota?.spawn ?? SPAWN

/** Which floor the player is on: 0 the ground, 1 upstairs in a two-storey house. */
export const playerLevel = { value: 0 }

/** Test builds: a fixed camera for screenshots (the player's camera then stays put). */
export const cameraOverride = { on: false }

/** A place to put the player at the next frame (Bab 1: waking in the rented room after a reload). */
export const teleport: { to: { x: number; z: number; heading: number } | null } = { to: null }

/** The traveller's right hand (Bab 1: what is carried goes there). */
export const playerHand: { bone: THREE.Object3D | null } = { bone: null }

/** Size of the character being played, against the model (set when the player appears). */
export const playerScale = { value: CHARACTERS.hamzah.scale }

/** The traveller's own feet: where the legs are in their stride (0..1; a foot lands at 0 and at 0.5) and how fast they go (0 in the saddle). */
export const playerGait = { phase: 0, speed: 0 }
