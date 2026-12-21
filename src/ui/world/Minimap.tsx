import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { input, setPaused } from '../../world/madinah/input'
import { BOUNDS } from '../../world/madinah/layout'
import { playerHeading, playerPosition } from '../../world/madinah/playerState'
import { hintMark, useBab1 } from '../../world/madinah/bab1/store'
import { CloseIcon, MapIcon } from '../icons'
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

/** Picture pixels per metre (set when the picture has loaded). */
let pxPerM = 1
const toMap = (x: number, z: number) => [(x - BOUNDS.x0) * pxPerM, (z - BOUNDS.z0) * pxPerM] as const
/** Where a world point sits on the whole map, in percent of its width and height. */
const pct = (x: number, z: number) => [((x - BOUNDS.x0) / W) * 100, ((z - BOUNDS.z0) / H) * 100] as const

/** The traveller: a gold arrowhead pointing where the character faces. */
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
  ctx.fillStyle = '#f6d27a'
  ctx.strokeStyle = '#3b2414'
  ctx.lineWidth = r * 0.22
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

/** Round map in the corner. It turns with the camera, so "up" is always where you look. */
function Mini({ img, onOpen }: { img: HTMLImageElement; onOpen: () => void }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const north = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const c = canvas.current
      if (!c) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const css = c.clientWidth
      if (c.width !== Math.round(css * dpr)) c.width = c.height = Math.round(css * dpr)
      const ctx = c.getContext('2d')!
      const w = c.width
      const scale = w / 2 / (MINI_RADIUS_M * pxPerM)
      // Turn the map so the camera's forward direction (-sin yaw, -cos yaw) points up.
      const turn = input.yaw
      const [px, py] = toMap(playerPosition.x, playerPosition.z)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#cdb07e'
      ctx.fillRect(0, 0, w, w)
      ctx.translate(w / 2, w / 2)
      ctx.rotate(turn)
      ctx.scale(scale, scale)
      ctx.drawImage(img, -px, -py)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      drawHint(ctx, w, scale, turn)
      drawArrow(ctx, w / 2, w / 2, arrowAngle(playerHeading.value) + turn, w * 0.075)
      // The north letter rides the rim.
      if (north.current) {
        const a = -Math.PI / 2 + turn
        const r = css / 2 - css * 0.085
        north.current.style.transform = `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r}px)`
      }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [img])

  return (
    <button className="minimap" onClick={onOpen} aria-label={t('world.map.open')} title={t('world.map.open')}>
      <canvas ref={canvas} className="minimap__canvas" aria-hidden="true" />
      <span className="minimap__ring" aria-hidden="true" />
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
  const mark = useBab1((s) => hintMark(s))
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
      const [x, y] = pct(playerPosition.x, playerPosition.z)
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
