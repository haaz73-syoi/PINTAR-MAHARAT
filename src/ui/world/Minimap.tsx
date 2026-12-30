import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { covered, useSetting, useSettings } from '../../app/settings'
import { input, setPaused } from '../../world/madinah/input'
import { playerHeading, playerPosition } from '../../world/madinah/playerState'
import { SURFACES, countryHeight, inCountry } from '../../world/madinah/medan'
import { tanda } from '../../world/misi/tanda'
import { boardOf } from '../../world/misi/tempat'
import { PORTAL } from '../../world/madinah/layout'
import { usePlace } from '../../app/place'
import type { City } from '../../world/kota/masuk'
import { CloseIcon } from '../icons'
import { Piece } from '../kit/Piece'
import { CELLS, MADINAH_SHEET, citySheet, drawCity, type MapSheet } from './peta'
import './Minimap.css'

/*
 * The minimap and the whole map of the place one is in (peta.ts says what is on them). Madinah has
 * the approved top-view picture (tools/peta/madinah_peta.py --game), drawn without words so that the
 * names can follow the chosen language; the other cities are drawn from their own plans. The scale
 * comes from the picture itself, so a sharper or smaller copy needs no change here.
 */
const MAP_SRC = '/peta/madinah.webp'
const ICONS_SRC = '/hud/ikon-peta.webp'
/** Metres from the centre to the rim of the minimap. */
const MINI_RADIUS_M = 85
/** Out in the dunes and on the mountains it shows more, or it would be all sand. */
const COUNTRY_RADIUS_M = 420

/** The map in use: what it shows, its picture pixels per metre, and the city it is of (null: Madinah). */
let view: { sheet: MapSheet; pxPerM: number; city: City | null } = { sheet: MADINAH_SHEET, pxPerM: 1, city: null }
const toMap = (x: number, z: number) => [(x - view.sheet.bounds.x0) * view.pxPerM, (z - view.sheet.bounds.z0) * view.pxPerM] as const
/** Where a world point sits on the whole map, in percent of its width and height. */
const pct = (x: number, z: number) => {
  const { x0, x1, z0, z1 } = view.sheet.bounds
  return [((x - x0) / (x1 - x0)) * 100, ((z - z0) / (z1 - z0)) * 100] as const
}
/** Beyond the edge of the picture. */
const outside = (x: number, z: number) => {
  if (!view.city) return inCountry(x, z)
  const { x0, x1, z0, z1 } = view.sheet.bounds
  return x < x0 || x > x1 || z < z0 || z > z1
}

/** Bare parchment under a silhouette, as if the houses had been left out for it. */
let bare: HTMLCanvasElement | null = null
function barePatch() {
  if (bare) return bare
  bare = document.createElement('canvas')
  bare.width = bare.height = 128
  const ctx = bare.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 20, 64, 64, 64)
  g.addColorStop(0, 'rgb(236 217 174 / 0.96)')
  g.addColorStop(0.62, 'rgb(236 217 174 / 0.88)')
  g.addColorStop(1, 'rgb(236 217 174 / 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return bare
}

function drawMarks(ctx: CanvasRenderingContext2D, icons: HTMLImageElement, w: number, scale: number, turn: number) {
  const k = view.pxPerM * scale
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const cell = icons.naturalHeight
  for (const m of view.sheet.marks) {
    const dx = (m.x - playerPosition.x) * k
    const dy = (m.z - playerPosition.z) * k
    const far = Math.hypot(dx, dy) / w
    if (far > 0.58) continue
    const d = m.size * w
    // Never cut in half by the ring: near it, the mark waits just inside, and fades once it is far.
    const pull = Math.min(1, (0.485 - m.size * 0.5) / Math.max(far, 1e-3))
    const x = w / 2 + (dx * c - dy * s) * pull
    const y = w / 2 + (dx * s + dy * c) * pull
    ctx.globalAlpha = Math.min(1, (0.58 - far) / 0.06)
    ctx.drawImage(barePatch(), x - d * 0.68, y - d * 0.6, d * 1.36, d * 1.2)
    ctx.drawImage(icons, CELLS.indexOf(m.icon) * cell, 0, cell, cell, x - d / 2, y - d / 2, d, d)
  }
  ctx.globalAlpha = 1
}

/** The traveller: a cut emerald with a pale edge, pointing where the character faces. */
function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, r: number) {
  const half = (side: 1 | -1) => {
    ctx.beginPath()
    ctx.moveTo(0, -r)
    ctx.lineTo(r * 0.78 * side, r * 0.84)
    ctx.lineTo(0, r * 0.44)
    ctx.closePath()
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.lineTo(r * 0.78, r * 0.84)
  ctx.lineTo(0, r * 0.44)
  ctx.lineTo(-r * 0.78, r * 0.84)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.shadowColor = 'rgb(40 22 8 / 0.6)'
  ctx.shadowBlur = r * 0.35
  ctx.strokeStyle = '#f7ebca'
  ctx.lineWidth = r * 0.26
  ctx.stroke()
  ctx.shadowBlur = 0
  half(-1)
  ctx.fillStyle = '#22a566'
  ctx.fill()
  half(1)
  ctx.fillStyle = '#0b6a3f'
  ctx.fill()
  ctx.restore()
}

/** Where the travel map is opened: the travellers' board, and in Madinah the great portal in the north too. */
const exits = () => [boardOf(view.city), ...(view.city ? [] : [PORTAL])]

/** The travellers' board, roof, map and posts, in a square of 20. */
const BOARD = 'M-7-4.600 0-7.400 7-4.600V-3H-7ZM-5.800-2H5.800V3.400H-5.800ZM-5.800 4.200H-4V7H-5.800ZM4 4.200H5.800V7H4Z'
let boardPath: Path2D | null = null

/**
 * The nearest way to the other cities: a red seal, like those on the travel map. It is always on the minimap:
 * too far off, it waits inside the ring on the side to go to; right beside the traveller, it stands clear
 * of the arrow.
 */
function drawBoard(ctx: CanvasRenderingContext2D, w: number, scale: number, turn: number) {
  const far = (e: { x: number; z: number }) => Math.hypot(e.x - playerPosition.x, e.z - playerPosition.z)
  const board = exits().reduce((a, b) => (far(b) < far(a) ? b : a))
  const k = view.pxPerM * scale
  const [dx, dy] = [(board.x - playerPosition.x) * k, (board.z - playerPosition.z) * k]
  const a = Math.atan2(dy, dx) + turn
  const r = w * 0.078
  const d = Math.max(w * 0.165, Math.min(w * 0.4, Math.hypot(dx, dy)))
  ctx.save()
  ctx.translate(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d)
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.shadowColor = 'rgb(40 22 8 / 0.6)'
  ctx.shadowBlur = r * 0.4
  ctx.fillStyle = '#a3281f'
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = '#f7ebca'
  ctx.lineWidth = r * 0.16
  ctx.stroke()
  ctx.scale(r / 11.5, r / 11.5)
  ctx.fillStyle = '#fbf0d2'
  ctx.fill((boardPath ??= new Path2D(BOARD)))
  ctx.restore()
}

/** A cut emerald in a pale setting: the goal, here and on the compass. */
function gem(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.beginPath()
  ctx.moveTo(0, -y)
  ctx.lineTo(x, 0)
  ctx.lineTo(0, y)
  ctx.lineTo(-x, 0)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#2b1a0c'
  ctx.lineWidth = x * 0.75
  ctx.stroke()
  ctx.strokeStyle = '#f7e3ae'
  ctx.lineWidth = x * 0.42
  ctx.stroke()
  ctx.fillStyle = '#12895a'
  ctx.fill()
}

/**
 * The next step: a dashed circle round the area it is in, or a pin on the very target.
 * Off the minimap, the gem waits on the rim and shows which way to go.
 */
function drawHint(ctx: CanvasRenderingContext2D, w: number, scale: number, turn: number) {
  const mark = tanda()
  if (!mark) return
  const k = view.pxPerM * scale
  const dx = (mark.x - playerPosition.x) * k
  const dy = (mark.z - playerPosition.z) * k
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const x = dx * c - dy * s
  const y = dx * s + dy * c
  const rim = w / 2 - w * 0.06
  const dist = Math.hypot(x, y)
  ctx.save()
  ctx.translate(w / 2, w / 2)
  if (dist - mark.r * k > rim) {
    const a = Math.atan2(y, x)
    ctx.translate(Math.cos(a) * rim, Math.sin(a) * rim)
    ctx.rotate(a + Math.PI / 2)
    gem(ctx, w * 0.036, w * 0.056)
  } else if (mark.pin) {
    ctx.translate(x, y)
    gem(ctx, w * 0.034, w * 0.05)
  } else {
    ctx.beginPath()
    ctx.arc(x, y, mark.r * k, 0, Math.PI * 2)
    ctx.fillStyle = 'rgb(20 120 74 / 0.16)'
    ctx.fill()
    ctx.setLineDash([w * 0.03, w * 0.02])
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#f7ebca'
    ctx.lineWidth = w * 0.022
    ctx.stroke()
    ctx.strokeStyle = '#0f7a48'
    ctx.lineWidth = w * 0.012
    ctx.stroke()
  }
  ctx.restore()
}

/*
 * The country round the town is on no picture: a small patch of it is drawn from the ground's own
 * heights, lit from the north-west, and drawn again when the traveller has gone some way.
 */
const PATCH = 72
const PATCH_M = 1400
let patch: { canvas: HTMLCanvasElement; x: number; z: number; known: number; city: City | null } | null = null
function countryPatch() {
  const { city } = view
  const known = city ? 0 : Object.keys(SURFACES).length
  const land = city?.land
  const height = (px: number, pz: number) => (land ? land.at(px, pz) : (countryHeight(px, pz) ?? 0))
  const [x, z] = [playerPosition.x, playerPosition.z]
  if (patch && patch.known === known && patch.city === city && Math.hypot(x - patch.x, z - patch.z) < 120) return patch
  const canvas = patch?.canvas ?? document.createElement('canvas')
  canvas.width = canvas.height = PATCH
  const ctx = canvas.getContext('2d')!
  const out = ctx.createImageData(PATCH, PATCH)
  const step = PATCH_M / PATCH
  const high = new Float32Array((PATCH + 1) ** 2)
  for (let j = 0; j <= PATCH; j++)
    for (let i = 0; i <= PATCH; i++) high[j * (PATCH + 1) + i] = height(x + (i - 0.5) * step - PATCH_M / 2, z + (j - 0.5) * step - PATCH_M / 2)
  for (let j = 0; j < PATCH; j++)
    for (let i = 0; i < PATCH; i++) {
      const h = high[(j + 1) * (PATCH + 1) + i + 1]
      const rise = (h - high[j * (PATCH + 1) + i]) / (step * 1.41)
      const light = Math.max(0.5, Math.min(1.25, 0.95 + rise * 0.7))
      const rock = Math.max(0, Math.min(1, (h - 9) / 14))
      const k = (j * PATCH + i) * 4
      const wet = land && land.toWater(x + (i + 0.5) * step - PATCH_M / 2, z + (j + 0.5) * step - PATCH_M / 2) < 0
      out.data[k] = wet ? 104 : (228 + (172 - 228) * rock) * light
      out.data[k + 1] = wet ? 146 : (206 + (138 - 206) * rock) * light
      out.data[k + 2] = wet ? 146 : (160 + (98 - 160) * rock) * light
      out.data[k + 3] = 255
    }
  ctx.putImageData(out, 0, 0)
  patch = { canvas, x, z, known, city }
  return patch
}

/** Off the minimap: a cream mark on the rim points back to the town. */
function drawHome(ctx: CanvasRenderingContext2D, w: number, turn: number) {
  const a = Math.atan2(-playerPosition.z, -playerPosition.x) + turn
  const rim = w / 2 - w * 0.06
  ctx.save()
  ctx.translate(w / 2 + Math.cos(a) * rim, w / 2 + Math.sin(a) * rim)
  ctx.rotate(a + Math.PI / 2)
  ctx.beginPath()
  ctx.moveTo(0, -w * 0.045)
  ctx.lineTo(w * 0.035, w * 0.02)
  ctx.lineTo(-w * 0.035, w * 0.02)
  ctx.closePath()
  ctx.fillStyle = '#fbf3df'
  ctx.strokeStyle = '#3b2414'
  ctx.lineWidth = w * 0.01
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}

/** Heading on the map: the character moves along (sin h, cos h) in x/z, and +z is down. */
const arrowAngle = (h: number) => Math.PI - h

type Picture = HTMLImageElement | HTMLCanvasElement
interface Sheets {
  map: Picture
  icons: HTMLImageElement
  sheet: MapSheet
}

/** The picture of the place one is in, and the silhouettes; null while they are on their way. */
function useMapImages(): Sheets | null {
  const place = usePlace((s) => s.place)
  const city = usePlace((s) => s.city)
  const [sheets, setSheets] = useState<(Sheets & { of: string }) | null>(null)
  useEffect(() => {
    // On the way to another city: there is nothing to draw yet.
    if (place !== 'madinah' && !city) return
    let here = true
    const load = (src: string) =>
      new Promise<HTMLImageElement>((done, fail) => {
        const i = new Image()
        i.decoding = 'async'
        i.onload = () => done(i)
        i.onerror = fail
        i.src = src
      })
    Promise.all([city ? null : load(MAP_SRC), load(ICONS_SRC)]).then(
      ([picture, icons]) => {
        if (!here) return
        const sheet = city ? citySheet(city) : MADINAH_SHEET
        const map: Picture = city ? drawCity(city) : picture!
        const tall = map instanceof HTMLImageElement ? map.naturalHeight : map.height
        view = { sheet, city, pxPerM: tall / (sheet.bounds.z1 - sheet.bounds.z0) }
        setSheets({ map, icons, sheet, of: place })
      },
      () => {},
    )
    return () => {
      here = false
    }
  }, [place, city])
  return sheets && sheets.of === place ? sheets : null
}

/** Round map in the corner. It turns with the camera, so "up" is where you look (or north, if Tetapan says so). */
function Mini({ map, icons, onOpen }: { map: Picture; icons: HTMLImageElement; onOpen: () => void }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const rose = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    let radius = MINI_RADIUS_M
    let was = ''
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const c = canvas.current
      if (!c) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const size = Math.round(c.clientWidth * dpr)
      const out = outside(playerPosition.x, playerPosition.z)
      radius += ((out ? COUNTRY_RADIUS_M : MINI_RADIUS_M) - radius) * 0.06
      // Turn the map so the camera's forward direction (-sin yaw, -cos yaw) points up, or leave north there.
      const turn = useSettings.getState().now.northUp ? 0 : input.yaw
      const mark = tanda()
      // Standing still and looking the same way: the last drawing is still true.
      const now = [size, radius.toFixed(1), turn.toFixed(4), playerHeading.value.toFixed(3), playerPosition.x.toFixed(2), playerPosition.z.toFixed(2), mark ? `${mark.x},${mark.z},${mark.pin}` : '', Object.keys(SURFACES).length].join()
      if (now === was || size === 0) return
      was = now
      if (c.width !== size) c.width = c.height = size
      const ctx = c.getContext('2d')!
      const w = size
      const scale = w / 2 / (radius * view.pxPerM)
      const [px, py] = toMap(playerPosition.x, playerPosition.z)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.imageSmoothingQuality = 'high'
      ctx.fillStyle = '#e6d0a2'
      ctx.fillRect(0, 0, w, w)
      ctx.translate(w / 2, w / 2)
      ctx.rotate(turn)
      ctx.scale(scale, scale)
      if (out || radius > MINI_RADIUS_M + 5) {
        const p = countryPatch()
        const wide = PATCH_M * view.pxPerM
        ctx.drawImage(p.canvas, (p.x - playerPosition.x) * view.pxPerM - wide / 2, (p.z - playerPosition.z) * view.pxPerM - wide / 2, wide, wide)
      }
      ctx.drawImage(map, -px, -py)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      drawMarks(ctx, icons, w, scale, turn)
      if (out) drawHome(ctx, w, turn)
      drawBoard(ctx, w, scale, turn)
      drawHint(ctx, w, scale, turn)
      drawArrow(ctx, w / 2, w / 2, arrowAngle(playerHeading.value) + turn, w * 0.083)
      // The star of the north and the three diamonds ride the rim.
      if (rose.current) rose.current.style.transform = `rotate(${turn}rad)`
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [map, icons])

  return (
    <button className="minimap" onClick={onOpen} aria-label={t('world.map.open')} title={t('world.map.open')}>
      <canvas ref={canvas} className="minimap__canvas" aria-hidden="true" />
      <span className="minimap__paper" aria-hidden="true" />
      <Piece name="cincin-peta" className="minimap__ring" />
      <span ref={rose} className="minimap__rose" aria-hidden="true">
        <Piece name="intan" />
        <Piece name="intan" />
        <Piece name="intan" />
        <Piece name="bintang-utara" />
      </span>
    </button>
  )
}

/** The next step on the whole map: the area circled, or the target pinned. */
function HintOnMap() {
  // (The map is opened standing still: where things are now is where they stay.)
  const [mark] = useState(tanda)
  if (!mark) return null
  const size = mark.pin ? undefined : `${((mark.r * 2) / (view.sheet.bounds.x1 - view.sheet.bounds.x0)) * 100}%`
  const [left, top] = pct(mark.x, mark.z)
  return (
    <span
      className="bigmap__hint"
      data-pin={mark.pin}
      style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }}
      aria-hidden="true"
    />
  )
}

/** The same seal on the whole map, with the board's name. (Madinah's portal has its name there already.) */
function BoardOnMap() {
  const { t } = useTranslation()
  const board = boardOf(view.city)
  const [left, top] = pct(board.x, board.z)
  // The name stands on the right of the seal, or on the left where another name is in the way.
  const taken = view.sheet.labels.some(([, x, z]) => x > board.x && x < board.x + 70 && Math.abs(z - board.z + 6) < 10)
  return (
    <span className="bigmap__board" data-side={taken ? 'left' : 'right'} style={{ left: `${left}%`, top: `${top}%` }}>
      <svg viewBox="-12 -12 24 30" aria-hidden="true">
        <path className="bigmap__pin" d="M0 17-5.600 9A10.600 10.600 0 1 1 5.600 9Z" />
        <path d={BOARD} transform="scale(0.92)" />
      </svg>
      <em>{t('world.travel.board')}</em>
    </span>
  )
}

/** Whole map, north up, with the area names in the chosen language. */
function Full({ map, sheet, onClose }: { map: Picture; sheet: MapSheet; onClose: () => void }) {
  const { t } = useTranslation()
  const place = usePlace((s) => s.place)
  const city = t(`world.cities.${place}`)
  const title = t('world.map.title', { city })
  const dialog = useRef<HTMLDivElement>(null)
  const me = useRef<HTMLSpanElement>(null)
  const [touch] = useState(() => window.matchMedia?.('(pointer: coarse)').matches ?? false)

  useEffect(() => {
    dialog.current?.focus()
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!me.current) return
      // Out in the country the mark waits at the edge of the picture.
      const [x, y] = pct(playerPosition.x, playerPosition.z).map((v) => Math.max(1, Math.min(99, v)))
      me.current.style.left = `${x}%`
      me.current.style.top = `${y}%`
      me.current.style.setProperty('--turn', `${arrowAngle(playerHeading.value)}rad`)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <div className="bigmap" role="dialog" aria-modal="true" aria-label={title} onPointerDown={(e) => e.stopPropagation()}>
      <div className="bigmap__panel sheet" ref={dialog} tabIndex={-1}>
        <header className="bigmap__head">
          <h2>{title}</h2>
          <button className="world__chip" onClick={onClose} aria-label={t('world.map.close')}>
            <CloseIcon />
            <span>{t('world.map.close')}</span>
          </button>
        </header>
        <div className="bigmap__sheet" style={{ '--map-w': sheet.bounds.x1 - sheet.bounds.x0, '--map-h': sheet.bounds.z1 - sheet.bounds.z0 } as CSSProperties}>
          {map instanceof HTMLImageElement ? <img src={map.src} alt="" draggable={false} /> : <div className="bigmap__drawn" ref={(el) => void el?.replaceChildren(map)} />}
          {sheet.labels.map(([id, x, z, align], i) => (
            <span key={id} className="bigmap__label" data-align={align} style={{ left: `${pct(x, z)[0]}%`, top: `${pct(x, z)[1]}%` }}>
              <b>{i + 1}</b>
              <span>{t(`world.areas.${id}`)}</span>
            </span>
          ))}
          <HintOnMap />
          <BoardOnMap />
          <span ref={me} className="bigmap__me">
            <svg viewBox="-10 -10 20 20" aria-hidden="true">
              <path className="bigmap__edge" d="M0-9 7 7.500 0 4-7 7.500Z" />
              <path d="M0-9 0 4-7 7.500Z" fill="#22a566" />
              <path d="M0-9 7 7.500 0 4Z" fill="#0b6a3f" />
            </svg>
            <em>{t('world.map.you')}</em>
          </span>
          <span className="bigmap__compass" aria-hidden="true">
            {t('world.map.north')}
            <Piece name="bintang-utara" />
          </span>
        </div>
        {/* On a phone the names would lie on top of each other: the map keeps the numbers, and the names stand here. */}
        <ol className="bigmap__names">
          {sheet.labels.map(([id], i) => (
            <li key={id}>
              <b>{i + 1}</b>
              {t(`world.areas.${id}`)}
            </li>
          ))}
        </ol>
        <p className="bigmap__note">{t('world.map.note', { city })} {t(touch ? 'world.map.shutTouch' : 'world.map.shut')}</p>
      </div>
    </div>
  )
}

/** Minimap in the corner; M (or a tap on it) opens the whole map, M or Esc closes it. */
export function Minimap() {
  const imgs = useMapImages()
  const [open, setOpen] = useState(false)
  const shown = useSetting('map')

  useEffect(() => {
    setPaused(open)
    const onKey = (e: KeyboardEvent) => {
      if (covered()) return
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyM') setOpen((o) => !o)
      if (open && e.key === 'Escape') {
        e.stopImmediatePropagation()
        setOpen(false)
      }
    }
    // Capture, so Esc closes the map before it would leave the world.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open])

  useEffect(() => () => setPaused(false), [])

  if (!imgs) return null
  return (
    <>
      {shown && <Mini map={imgs.map} icons={imgs.icons} onOpen={() => setOpen(true)} />}
      {open && <Full map={imgs.map} sheet={imgs.sheet} onClose={() => setOpen(false)} />}
    </>
  )
}
