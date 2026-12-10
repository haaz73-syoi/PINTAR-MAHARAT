import { useMemo } from 'react'
import * as THREE from 'three'
import { cityMaterials, stoneBox } from './stone'
import { archFrameGeometry, archHeight, archShape, arcadeGeometry, type Opening } from './shapes'
import { Crenellation, Dome, Minaret } from './parts'

/*
 * The great mosque, facing +z (towards the traveller).
 * Prayer hall behind a deep arcaded portico, a tall carved portal in the
 * middle, a gilded central dome with four lesser domes, four minarets.
 * Sizes are in world units (roughly metres).
 */

const HALL_W = 58
const HALL_D = 30
const HALL_H = 13
const PORTICO_D = 5
const PORTICO_H = 10
const FRONT_Z = HALL_D / 2 + PORTICO_D

function ArcadeFront() {
  const mats = cityMaterials()
  const geometry = useMemo(() => {
    const openings: Opening[] = []
    const bays = 11
    const bay = HALL_W / bays
    for (let i = 0; i < bays; i++) {
      const cx = -HALL_W / 2 + bay * (i + 0.5)
      if (Math.abs(cx) < bay) continue // the portal takes the centre
      openings.push({ cx, w: bay * 0.62, spring: PORTICO_H * 0.42 })
    }
    return arcadeGeometry(HALL_W, PORTICO_H, 1.1, openings)
  }, [])
  // Lanterns hang in each arch; a warm door glows on the back wall.
  const bays = 11
  const bay = HALL_W / bays
  const doorGeo = useMemo(() => new THREE.ShapeGeometry(archShape(bay * 0.34, PORTICO_H * 0.3), 8), [bay])
  const centres = Array.from({ length: bays }, (_, i) => -HALL_W / 2 + bay * (i + 0.5)).filter((cx) => Math.abs(cx) >= bay)
  const lanternTop = archHeight(bay * 0.62, PORTICO_H * 0.42)

  return (
    <group>
      <mesh geometry={geometry} material={cityMaterials().stoneWarm} position={[0, 0, FRONT_Z]} castShadow receiveShadow />
      {/* Portico roof and floor. */}
      <mesh geometry={useMemo(() => stoneBox(HALL_W + 0.6, 0.7, PORTICO_D + 0.6), [])} material={mats.stoneWarm} position={[0, PORTICO_H + 0.35, HALL_D / 2 + PORTICO_D / 2]} castShadow receiveShadow />
      <mesh material={mats.marble} position={[0, 0.15, HALL_D / 2 + PORTICO_D / 2]} receiveShadow>
        <boxGeometry args={[HALL_W, 0.3, PORTICO_D]} />
      </mesh>
      {centres.map((cx) => (
        <group key={cx}>
          <mesh geometry={doorGeo} material={mats.lampSoft} position={[cx, 0.3, HALL_D / 2 + 0.02]} />
          <mesh material={mats.lamp} position={[cx, lanternTop - 1.6, FRONT_Z - 0.6]}>
            <sphereGeometry args={[0.32, 12, 8]} />
          </mesh>
          <mesh material={mats.gold} position={[cx, lanternTop - 0.7, FRONT_Z - 0.6]}>
            <cylinderGeometry args={[0.02, 0.02, 1.4, 4]} />
          </mesh>
        </group>
      ))}
      <Crenellation edges={[[-HALL_W / 2, FRONT_Z, -8, FRONT_Z], [8, FRONT_Z, HALL_W / 2, FRONT_Z]]} y={PORTICO_H + 0.7} />
    </group>
  )
}

/** The central portal (pishtaq): a tall frame with nested arches stepping inward. */
function Portal() {
  const mats = cityMaterials()
  const W = 15
  const H = 22
  const layers = useMemo(() => {
    const list: { geo: THREE.BufferGeometry; z: number; mat: 'stoneWarm' | 'stone' | 'stoneShade' }[] = []
    const steps = 5
    for (let i = 0; i < steps; i++) {
      const outerW = i === 0 ? W : W * 0.62 - i * 0.9 + 1.8
      const outerH = i === 0 ? H : H * 0.78 - i * 0.9
      const w = W * 0.62 - (i + 1) * 0.9
      const spring = H * 0.38 - i * 0.55
      list.push({ geo: archFrameGeometry(outerW, outerH, w, spring, 0.9), z: -i * 0.85, mat: i === 0 ? 'stoneWarm' : i % 2 ? 'stone' : 'stoneShade' })
    }
    return list
  }, [])
  const innerW = W * 0.62 - 5 * 0.9
  const doorGeo = useMemo(() => new THREE.ShapeGeometry(archShape(innerW * 0.55, H * 0.2), 10), [innerW])
  const panelGeo = useMemo(() => new THREE.ShapeGeometry(archShape(innerW * 0.9, H * 0.36), 10), [innerW])

  return (
    <group position={[0, 0, FRONT_Z + 0.8]}>
      {layers.map((l, i) => (
        <mesh key={i} geometry={l.geo} material={mats[l.mat]} position={[0, 0, l.z]} castShadow receiveShadow />
      ))}
      <mesh geometry={panelGeo} material={mats.recess} position={[0, 0, -5 * 0.85]} />
      <mesh geometry={doorGeo} material={mats.lamp} position={[0, 0, -5 * 0.85 + 0.05]} />
      {/* Gold calligraphy band across the portal's top. */}
      <mesh material={mats.gold} position={[0, H - 2.4, 0.5]}>
        <boxGeometry args={[W * 0.8, 0.9, 0.1]} />
      </mesh>
      <mesh material={mats.recess} position={[0, H - 2.4, 0.52]}>
        <boxGeometry args={[W * 0.74, 0.5, 0.05]} />
      </mesh>
      {/* Side pilasters ending in small lanterns. */}
      {[-W / 2 + 0.6, W / 2 - 0.6].map((x) => (
        <group key={x} position={[x, 0, 0.3]}>
          <mesh material={mats.stoneWarm} position={[0, H / 2 + 1, 0]} castShadow>
            <cylinderGeometry args={[0.55, 0.6, H + 2, 8]} />
          </mesh>
          <mesh material={mats.gold} position={[0, H + 2.4, 0]}>
            <coneGeometry args={[0.6, 1.4, 8]} />
          </mesh>
        </group>
      ))}
      <Crenellation edges={[[-W / 2, 0, W / 2, 0]]} y={H} size={1} />
    </group>
  )
}

function Hall() {
  const mats = cityMaterials()
  const body = useMemo(() => stoneBox(HALL_W, HALL_H, HALL_D), [])
  const sideWindow = useMemo(() => new THREE.ShapeGeometry(archShape(1.3, 2.2), 6), [])
  return (
    <group>
      <mesh geometry={body} material={mats.stone} position={[0, HALL_H / 2, 0]} castShadow receiveShadow />
      <mesh geometry={useMemo(() => stoneBox(HALL_W + 1, 0.6, HALL_D + 1), [])} material={mats.stoneWarm} position={[0, HALL_H, 0]} castShadow />
      {/* Upper clerestory windows above the portico roof. */}
      {Array.from({ length: 14 }, (_, i) => -HALL_W / 2 + 2.5 + i * ((HALL_W - 5) / 13)).filter((x) => Math.abs(x) > 9).map((x) => (
        <mesh key={x} geometry={sideWindow} material={mats.lampSoft} position={[x, PORTICO_H + 0.9, HALL_D / 2 + 0.02]} />
      ))}
      {[-1, 1].map((side) =>
        Array.from({ length: 7 }, (_, i) => -HALL_D / 2 + 3 + i * ((HALL_D - 6) / 6)).map((z) => (
          <mesh key={`${side}${z}`} geometry={sideWindow} material={mats.lampSoft} position={[side * (HALL_W / 2 + 0.02), 4, z]} rotation-y={side * Math.PI / 2} />
        )),
      )}
      <Crenellation
        edges={[
          [-HALL_W / 2, HALL_D / 2, HALL_W / 2, HALL_D / 2],
          [HALL_W / 2, HALL_D / 2, HALL_W / 2, -HALL_D / 2],
          [HALL_W / 2, -HALL_D / 2, -HALL_W / 2, -HALL_D / 2],
          [-HALL_W / 2, -HALL_D / 2, -HALL_W / 2, HALL_D / 2],
        ]}
        y={HALL_H + 0.3}
      />
    </group>
  )
}

export function GreatMosque() {
  const mats = cityMaterials()
  return (
    <group>
      {/* A raised plinth so the mosque sits above the town. */}
      <mesh geometry={useMemo(() => stoneBox(HALL_W + 26, 1.6, HALL_D + 26), [])} material={mats.stoneShade} position={[0, -0.5, 3]} receiveShadow />
      <group position={[0, 0.3, 0]}>
        <Hall />
        <ArcadeFront />
        <Portal />
        {/* Central gilded dome on a square base. */}
        <group position={[0, HALL_H + 0.3, -1]}>
          <mesh geometry={useMemo(() => stoneBox(20, 3, 20), [])} material={mats.stoneWarm} position={[0, 1.5, 0]} castShadow />
          <Crenellation edges={[[-10, 10, 10, 10], [10, 10, 10, -10], [10, -10, -10, -10], [-10, -10, -10, 10]]} y={3} size={0.8} />
          <group position={[0, 3, 0]}>
            <Dome radius={8.5} height={10.5} drum={4.2} gilded windows={16} />
          </group>
        </group>
        {[
          [-19, 7], [19, 7], [-19, -9], [19, -9],
        ].map(([x, z]) => (
          <group key={`${x}${z}`} position={[x, HALL_H + 0.3, z]}>
            <Dome radius={3.6} height={4.2} drum={1.8} windows={8} />
          </group>
        ))}
        {[
          [-HALL_W / 2 - 2.5, FRONT_Z - 1.5, 44],
          [HALL_W / 2 + 2.5, FRONT_Z - 1.5, 44],
          [-HALL_W / 2 - 2, -HALL_D / 2 + 1, 36],
          [HALL_W / 2 + 2, -HALL_D / 2 + 1, 36],
        ].map(([x, z, h]) => (
          <group key={`${x}${z}`} position={[x, 0, z]}>
            <Minaret height={h} base={h > 40 ? 3.4 : 3} />
          </group>
        ))}
      </group>
    </group>
  )
}
