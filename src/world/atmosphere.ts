import * as THREE from 'three'

/** The setting sun sits just above the horizon, off to the right of the city. */
export const SUN_DIRECTION = new THREE.Vector3(0.36, 0.05, -1).normalize()
/**
 * The golden light that falls on the city's face. A little artistic licence:
 * it comes from over the traveller's shoulder so the stone glows, rather
 * than from the sun in view, which would leave the city in silhouette.
 */
export const KEY_LIGHT_DIRECTION = new THREE.Vector3(0.75, 0.32, 0.58).normalize()
export const MOON_DIRECTION = new THREE.Vector3(-0.3, 0.21, -1).normalize()
export const HORIZON_COLOR = '#d98f5c'
