import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useShallow } from 'zustand/react/shallow'
import { input, setPaused } from '../../world/madinah/input'
import { BOUNDS, LAYOUT } from '../../world/madinah/layout'
import { GUESTHOUSE, TROUGH } from '../../world/madinah/bab1/places'
import { playerHeading, playerPosition } from '../../world/madinah/playerState'
import { SURFACES, countryHeight, inCountry } from '../../world/madinah/medan'
import { hintMark, useBab1 } from '../../world/madinah/bab1/store'
import { CloseIcon, MapIcon } from '../icons'
import { khatam } from './khatam'
import './Minimap.css'

/*
 * The approved top-view map (tools/peta/madinah_peta.py --game), drawn without words so
 * that the names can follow the chosen language. It covers the whole world (BOUNDS, 1240 x 800 m):
 * the town, the other masjids round it and Jannatul Baqi' to the east. Its scale comes from the
 * picture itself, so a sharper or smaller copy needs no change here.
 */
const MAP_SRC = '/peta/madinah.webp'
const W = BOUNDS.x1 - BOUNDS.x0
const H = BOUNDS.z1 - BOUNDS.z0
/** Metres from the centre to the rim of the minimap. */
const MINI_RADIUS_M = 55
/** Out in the dunes and on the mountains it shows more, or it would be all sand. */
const COUNTRY_RADIUS_M = 420

/** Picture pixels per metre (set when the picture has loaded). */
let pxPerM = 1
const toMap = (x: number, z: number) => [(x - BOUNDS.x0) * pxPerM, (z - BOUNDS.z0) * pxPerM] as const
/** Where a world point sits on the whole map, in percent of its width and height. */
const pct = (x: number, z: number) => [((x - BOUNDS.x0) / W) * 100, ((z - BOUNDS.z0) / H) * 100] as const

/** Places worth finding again, as small ink marks: a dome, a stall, a house, a tent, a trough. */
const MARKS: { x: number; z: number; draw: string }[] = [
  ...([[0, -30], [60, 300], [-245, 110], [-305, 66], [-307, -28], [-226, -105], [-252, -160], [-250, -192], [-322, -210], [85, -322], [-305, 280]] as const).map(([x, z]) => ({
    x,
    z,
    draw: 'M-5.5 5.5V1.5H-4.4C-4.4-2-2.2-3.4 0-5 2.2-3.4 4.4-2 4.4 1.5H5.5V5.5ZM0-5V-7.4',
  })),
  { x: LAYOUT.zones.pasar.x, z: LAYOUT.zones.pasar.z, draw: 'M-5.8-4.500H5.800L6.5-1C5.5.8 3.8.8 3.2-.4 2.4.9.7.9 0-.4-.7.9-2.4.9-3.2-.4-3.8.8-5.5.8-6.5-1ZM-5 1.500V5.500H5V1.5' },
  { x: GUESTHOUSE.x, z: GUESTHOUSE.z, draw: 'M-6 0 0-5.5 6 0M-4.3-1.200V5.200H4.300V-1.200M-1.3 5.200V1.500H1.300V5.2' },
  { x: LAYOUT.zones.karavan.x, z: LAYOUT.zones.karavan.z, draw: 'M-6.5 5 0-5 6.5 5ZM0-5V-7M-1.7 5 0 .5 1.7 5' },
  { x: TROUGH.x, z: TROUGH.z, draw: 'M3.5 6C4.8 1.5 4-3-.5-4.600L-1-6.5-2.6-4.300C-4.6-3.2-5.7-.6-6.1 1.800L-4.3 3 -.8.900C-2 2.6-2.4 4-2.4 6Z' },
]

function drawMarks(ctx: CanvasRenderingContext2D, w: number, scale: number, turn: number) {
  const k = pxPerM * scale
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const u = w / 170
  for (const m of MARKS) {
    const dx = (m.x - playerPosition.x) * k
    const dy = (m.z - playerPosition.z) * k
    if (Math.hypot(dx, dy) > w * 0.42) continue
    ctx.save()
    ctx.translate(w / 2 + dx * c - dy * s, w / 2 + dx * s + dy * c)
    ctx.scale(u, u)
    ctx.beginPath()
    ctx.arc(0, 0, 11, 0, Math.PI * 2)
    ctx.fillStyle = '#f5ebd4'
    ctx.strokeStyle = '#a37e40'
    ctx.lineWidth = 1.5
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = '#3b2414'
    ctx.lineWidth = 1.4
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.stroke(new Path2D(m.draw))
    ctx.restore()
  }
}

/** The traveller: an emerald arrowhead edged in gold, pointing where the character faces. */
function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, r: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.lineTo(r * 0.72, r * 0.8)
  ctx.lineTo(0, r * 0.38)
  ctx.lineTo(-r * 0.72, r * 0.8)
  ctx.closePath()
  ctx.fillStyle = '#12604c'
  ctx.strokeStyle = '#f3dfae'
  ctx.lineWidth = r * 0.3
  ctx.lineJoin = 'round'
  ctx.shadowColor = 'rgb(0 0 0 / 0.45)'
  ctx.shadowBlur = r * 0.6
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.fill()
  ctx.restore()
}

/**
 * Bab 1's hint: a dashed circle round the area (first hint) or a pin on the target (second).
 * Off the minimap, a small gold mark on the rim shows which way to go.
 */
function drawHint(ctx: CanvasRenderingContext2D, w: number, scale: number, turn: number) {
  const mark = hintMark(useBab1.getState())
  if (!mark) return
  const k = pxPerM * scale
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
    ctx.beginPath()
    ctx.moveTo(0, -w * 0.045)
    ctx.lineTo(w * 0.035, w * 0.02)
    ctx.lineTo(-w * 0.035, w * 0.02)
    ctx.closePath()
    ctx.fillStyle = '#f6d27a'
    ctx.strokeStyle = '#3b2414'
    ctx.lineWidth = w * 0.01
    ctx.stroke()
    ctx.fill()
  } else if (mark.pin) {
    ctx.beginPath()
    ctx.arc(x, y, w * 0.035, 0, Math.PI * 2)
    ctx.fillStyle = '#f6d27a'
    ctx.strokeStyle = '#3b2414'
    ctx.lineWidth = w * 0.012
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.arc(x, y, mark.r * k, 0, Math.PI * 2)
    ctx.setLineDash([w * 0.025, w * 0.018])
    ctx.strokeStyle = '#f6d27a'
    ctx.lineWidth = w * 0.014
    ctx.fillStyle = 'rgb(246 210 122 / 0.14)'
    ctx.fill()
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
let patch: { canvas: HTMLCanvasElement; x: number; z: number; known: number } | null = null
function countryPatch() {
  const known = Object.keys(SURFACES).length
  const [x, z] = [playerPosition.x, playerPosition.z]
  if (patch && patch.known === known && Math.hypot(x - patch.x, z - patch.z) < 120) return patch
  const canvas = patch?.canvas ?? document.createElement('canvas')
  canvas.width = canvas.height = PATCH
  const ctx = canvas.getContext('2d')!
  const out = ctx.createImageData(PATCH, PATCH)
  const step = PATCH_M / PATCH
  const high = new Float32Array((PATCH + 1) ** 2)
  for (let j = 0; j <= PATCH; j++)
    for (let i = 0; i <= PATCH; i++) high[j * (PATCH + 1) + i] = countryHeight(x + (i - 0.5) * step - PATCH_M / 2, z + (j - 0.5) * step - PATCH_M / 2) ?? 0
  for (let j = 0; j < PATCH; j++)
    for (let i = 0; i < PATCH; i++) {
      const h = high[(j + 1) * (PATCH + 1) + i + 1]
      const rise = (h - high[j * (PATCH + 1) + i]) / (step * 1.41)
      const light = Math.max(0.5, Math.min(1.25, 0.95 + rise * 0.7))
      const rock = Math.max(0, Math.min(1, (h - 9) / 14))
      const k = (j * PATCH + i) * 4
      out.data[k] = (205 + (168 - 205) * rock) * light
      out.data[k + 1] = (176 + (122 - 176) * rock) * light
      out.data[k + 2] = (126 + (92 - 126) * rock) * light
      out.data[k + 3] = 255
    }
  ctx.putImageData(out, 0, 0)
  patch = { canvas, x, z, known }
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

function useMapImage() {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    const i = new Image()
    i.decoding = 'async'
    i.onload = () => {
      pxPerM = i.naturalHeight / H
      setImg(i)
    }
    i.src = MAP_SRC
  }, [])
  return img
}

/** The map's frame: a compass ring of gold, ticked every fifteen degrees, a star at each quarter. */
function CompassRing() {
  return (
    <svg className="minimap__ring" viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="93" fill="none" stroke="#2b1a10" strokeWidth="12" />
      <circle cx="100" cy="100" r="98.2" fill="none" stroke="url(#hud-gold)" strokeWidth="2.6" />
      <circle cx="100" cy="100" r="87" fill="none" stroke="url(#hud-gold)" strokeWidth="2" />
      {Array.from({ length: 24 }, (_, i) => (
        <path key={i} d={i % 2 ? 'M100 4.500V8.5' : 'M100 4V11'} transform={`rotate(${i * 15} 100 100)`} stroke="#c6a15b" strokeWidth={i % 2 ? 0.9 : 1.4} />
      ))}
      {[45, 135, 225, 315].map((a) => (
        <path key={a} d={khatam(100, 7.5, 7.5)} transform={`rotate(${a} 100 100)`} fill="#123f35" stroke="url(#hud-gold)" strokeWidth="1.4" strokeLinejoin="round" />
      ))}
    </svg>
  )
}

/** Round map in the corner. It turns with the camera, so "up" is always where you look. */
function Mini({ img, onOpen }: { img: HTMLImageElement; onOpen: () => void }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const north = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    let radius = MINI_RADIUS_M
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const c = canvas.current
      if (!c) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const css = c.clientWidth
      if (c.width !== Math.round(css * dpr)) c.width = c.height = Math.round(css * dpr)
      const ctx = c.getContext('2d')!
      const w = c.width
      const out = inCountry(playerPosition.x, playerPosition.z)
      radius += ((out ? COUNTRY_RADIUS_M : MINI_RADIUS_M) - radius) * 0.06
      const scale = w / 2 / (radius * pxPerM)
      // Turn the map so the camera's forward direction (-sin yaw, -cos yaw) points up.
      const turn = input.yaw
      const [px, py] = toMap(playerPosition.x, playerPosition.z)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#cdb07e'
      ctx.fillRect(0, 0, w, w)
      ctx.translate(w / 2, w / 2)
      ctx.rotate(turn)
      ctx.scale(scale, scale)
      if (out || radius > MINI_RADIUS_M + 5) {
        const p = countryPatch()
        const size = PATCH_M * pxPerM
        ctx.drawImage(p.canvas, (p.x - playerPosition.x) * pxPerM - size / 2, (p.z - playerPosition.z) * pxPerM - size / 2, size, size)
      }
      ctx.drawImage(img, -px, -py)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      drawMarks(ctx, w, scale, turn)
      if (out) drawHome(ctx, w, turn)
      drawHint(ctx, w, scale, turn)
      drawArrow(ctx, w / 2, w / 2, arrowAngle(playerHeading.value) + turn, w * 0.075)
      // The north letter rides the rim.
      if (north.current) {
        const a = -Math.PI / 2 + turn
        const r = css / 2 - css * 0.035
        north.current.style.transform = `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px)`
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [img])

  return (
    <button className="minimap" onClick={onOpen} aria-label={t('world.map.open')} title={t('world.map.open')}>
      <canvas ref={canvas} className="minimap__canvas" aria-hidden="true" />
      <span className="minimap__paper" aria-hidden="true" />
      <CompassRing />
      <span ref={north} className="minimap__north" aria-hidden="true">
        {t('world.map.north')}
      </span>
      <span className="minimap__key" aria-hidden="true">
        <MapIcon />M
      </span>
    </button>
  )
}

/** Area names: id, x, z, and where the name sits against that point (it ends there near the east edge, starts there near the west). */
const LABELS = [
  ['karavan', 0, 134, 'mid'],
  ['pasar', 26, 95, 'mid'],
  ['masjid', 0, -66, 'mid'],
  ['rumah_ilmu', -82, -40, 'mid'],
  ['kebun', 178, -84, 'end'],
  ['portal', 0, -374, 'mid'],
  ['quba', 60, 252, 'mid'],
  ['birali', -362, 212, 'start'],
  ['ghamamah', -245, 88, 'mid'],
  ['abubakar', -322, 46, 'start'],
  ['ali', -334, -56, 'start'],
  ['khandaq', -200, -100, 'start'],
  ['salman', -232, -160, 'start'],
  ['fath', -250, -226, 'mid'],
  ['qiblatain', -362, -260, 'start'],
  ['pemanah', 92, -224, 'mid'],
  ['syuhada', 140, -322, 'start'],
  ['baqi', 480, 60, 'mid'],
] as const

/** Bab 1's hint on the whole map: the area circled, or the target pinned. */
function HintOnMap() {
  // hintMark makes a new object each time: compared by its values, or it would draw without end.
  const mark = useBab1(useShallow(hintMark))
  if (!mark) return null
  const size = mark.pin ? undefined : `${((mark.r * 2) / W) * 100}%`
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

/** Whole map, north up, with the area names in the chosen language. */
function Full({ img, onClose }: { img: HTMLImageElement; onClose: () => void }) {
  const { t } = useTranslation()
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
    <div className="bigmap" role="dialog" aria-modal="true" aria-label={t('world.map.title')} onPointerDown={(e) => e.stopPropagation()}>
      <div className="bigmap__panel" ref={dialog} tabIndex={-1}>
        <header className="bigmap__head">
          <h2>{t('world.map.title')}</h2>
          <button className="world__chip" onClick={onClose} aria-label={t('world.map.close')}>
            <CloseIcon />
            <span>{t('world.map.close')}</span>
          </button>
        </header>
        <div className="bigmap__sheet">
          <img src={img.src} alt="" draggable={false} />
          {LABELS.map(([id, x, z, align], i) => (
            <span key={id} className="bigmap__label" data-align={align} style={{ left: `${pct(x, z)[0]}%`, top: `${pct(x, z)[1]}%` }}>
              <b>{i + 1}</b>
              {t(`world.areas.${id}`)}
            </span>
          ))}
          <HintOnMap />
          <span ref={me} className="bigmap__me">
            <svg viewBox="-10 -10 20 20" aria-hidden="true">
              <path d="M0,-9 L6.5,7.2 L0,3.4 L-6.5,7.2Z" />
            </svg>
            <em>{t('world.map.you')}</em>
          </span>
          <span className="bigmap__compass" aria-hidden="true">
            {t('world.map.north')}
          </span>
        </div>
        <p className="bigmap__note">{t(touch ? 'world.map.noteTouch' : 'world.map.note')}</p>
      </div>
    </div>
  )
}

/** Minimap in the corner; M (or a tap on it) opens the whole map, M or Esc closes it. */
export function Minimap() {
  const img = useMapImage()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setPaused(open)
    const onKey = (e: KeyboardEvent) => {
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

  if (!img) return null
  return (
    <>
      <Mini img={img} onOpen={() => setOpen(true)} />
      {open && <Full img={img} onClose={() => setOpen(false)} />}
    </>
  )
}
