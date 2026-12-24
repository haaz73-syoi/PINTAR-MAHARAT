import { useEffect, useRef } from 'react'
import { useLessMotion } from '../app/settings'
import './MenuArt.css'

/** The painting behind the main menu. Until it exists, the 3D desert stands in. */
export const MENU_ART = '/brand/latar-menu.webp'

/**
 * Brings the still painting to life: it leans away from the pointer
 * (parallax), breathes in a slow zoom, and golden dust drifts up
 * through the warm light.
 */
export function MenuArt() {
  const root = useRef<HTMLDivElement>(null)
  const dust = useRef<HTMLCanvasElement>(null)
  const still = useLessMotion()

  useEffect(() => {
    const el = root.current
    if (!el || still) return
    let frame = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        el.style.setProperty('--px', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3))
        el.style.setProperty('--py', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3))
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(frame)
    }
  }, [still])

  useEffect(() => {
    const canvas = dust.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || still) return
    let w = 0
    let h = 0
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const motes = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.8,
      speed: 0.006 + Math.random() * 0.018,
      sway: Math.random() * Math.PI * 2,
      glow: 0.25 + Math.random() * 0.6,
    }))

    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      for (const m of motes) {
        m.y -= m.speed * dt
        m.sway += dt * 0.6
        if (m.y < -0.02) {
          m.y = 1.02
          m.x = Math.random()
        }
        const x = (m.x + Math.sin(m.sway) * 0.006) * w
        const y = m.y * h
        const twinkle = m.glow * (0.6 + 0.4 * Math.sin(m.sway * 2.3))
        const g = ctx.createRadialGradient(x, y, 0, x, y, m.r * 4)
        g.addColorStop(0, `rgba(255, 214, 140, ${twinkle})`)
        g.addColorStop(1, 'rgba(255, 180, 90, 0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(x, y, m.r * 4, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ctx.clearRect(0, 0, w, h)
      window.removeEventListener('resize', resize)
    }
  }, [still])

  return (
    <div className="menu-art" ref={root}>
      <div className="menu-art__frame">
        <img className="menu-art__image" src={MENU_ART} alt="" decoding="async" fetchPriority="high" />
        <div className="menu-art__glow" />
      </div>
      <canvas className="menu-art__dust" ref={dust} />
    </div>
  )
}
