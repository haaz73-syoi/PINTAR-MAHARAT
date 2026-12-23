import * as THREE from 'three'
import type { SkyPalette } from './DuskSky'

/*
 * The light of the character selection court: a clear morning, white sun from over the viewer's
 * right shoulder, so every face and every colour of cloth reads as it is. The picture of the masjid
 * behind (tools/pentas) is taken in this same light: take it again if anything here changes.
 */
export const STAGE_SUN = new THREE.Vector3(6, 9, 7)

export const STAGE_SKY: SkyPalette = {
  zenith: '#2c6db8',
  mid: '#7fb6e6',
  horizon: '#e3edf3',
  glow: '#fffaf0',
  sun: STAGE_SUN.clone().normalize(),
  moon: new THREE.Vector3(0, -1, 0),
}

export const STAGE_LIGHT = {
  sun: '#fff7ea',
  sunIntensity: 2.7,
  hemiSky: '#dcebfa',
  hemiGround: '#cfc6b8',
  hemiIntensity: 1.15,
  fog: '#dfe9ef',
  fogDensity: 0.0022,
  exposure: 0.92,
}

/** Where Masjid Nabawi stands: far enough for the minarets to stand whole, on the side the panel leaves open. */
export const NABAWI = { side: 22, back: -158, turn: 0.72 }
/** The viewer's eye when the picture is taken. */
export const STAGE_EYE = new THREE.Vector3(0, 1.75, 7.6)
