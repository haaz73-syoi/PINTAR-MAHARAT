import type { ReactNode } from 'react'
import { khatam } from './khatam'

/*
 * The HUD's drawings: engraved gold on leather, one hand for all of them. Their gradients are
 * defined once (HudDefs) and shared.
 */
export function HudDefs() {
  return (
    <svg className="hud-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <linearGradient id="hud-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0dba8" />
          <stop offset="0.38" stopColor="#c6a15b" />
          <stop offset="0.62" stopColor="#a37e40" />
          <stop offset="1" stopColor="#d8b874" />
        </linearGradient>
        <linearGradient id="hud-bronze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a87a4b" />
          <stop offset="1" stopColor="#5f4025" />
        </linearGradient>
        <linearGradient id="hud-hide" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor="#8a5b39" />
          <stop offset="1" stopColor="#4a2f1e" />
        </linearGradient>
        <linearGradient id="hud-page" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5ebd4" />
          <stop offset="1" stopColor="#d6bd8c" />
        </linearGradient>
        <linearGradient id="hud-green" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3d9379" />
          <stop offset="1" stopColor="#123f35" />
        </linearGradient>
        <radialGradient id="hud-coin" cx="0.36" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#f7e6b8" />
          <stop offset="0.45" stopColor="#cfa95f" />
          <stop offset="1" stopColor="#7d5a2a" />
        </radialGradient>
        <radialGradient id="hud-well" cx="0.5" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#6b4730" />
          <stop offset="1" stopColor="#2b1a10" />
        </radialGradient>
      </defs>
    </svg>
  )
}

/** A round leather well in a thin gold ring, the star of two squares showing behind it. */
export function Medallion({ children, on = true }: { children: ReactNode; on?: boolean }) {
  return (
    <svg className="medallion" viewBox="0 0 64 64" aria-hidden="true" data-on={on}>
      <path d={khatam(32, 32, 31)} fill="#3a2416" stroke="url(#hud-gold)" strokeWidth="1.1" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="22.6" fill="url(#hud-well)" stroke="url(#hud-gold)" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="20.4" fill="none" stroke="#c6a15b" strokeOpacity="0.35" strokeWidth="0.6" />
      <g className="medallion__art" transform="translate(14 14) scale(0.75)">
        {children}
      </g>
    </svg>
  )
}

const LINE = { stroke: '#2b1a10', strokeWidth: 1.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
const GOLD = { fill: 'none', stroke: 'url(#hud-gold)', strokeLinejoin: 'round', strokeLinecap: 'round' } as const

/** The things of the quick bar, on a 48-unit grid. */
const ART = {
  barang: (
    <>
      <path d="M13 19C13 9 17.5 5 24 5s11 4 11 14" {...GOLD} strokeWidth="2.6" />
      <path d="M7.5 18h33l2.2 20.5a4 4 0 0 1-4 4.5H9.3a4 4 0 0 1-4-4.5z" fill="url(#hud-hide)" {...LINE} />
      <path d="M7.5 18h33l-1.6 10.5c-4 3.7-9 5.2-14.9 5.2S13.1 32.2 9.1 28.5z" fill="#9a6a44" {...LINE} />
      <path d="M10.6 21.2h26.8l-1 6.3c-3.5 2.9-7.7 4-12.4 4s-8.9-1.1-12.4-4z" {...GOLD} strokeWidth="0.9" strokeDasharray="1.8 1.6" />
      <path d="M20.8 30.5h6.4v7.2a3.2 3.2 0 0 1-6.4 0z" fill="url(#hud-gold)" {...LINE} strokeWidth="1.1" />
    </>
  ),
  kitab: (
    <>
      <path d="M4 12.5c7-2.7 14-2.2 20 1.8 6-4 13-4.5 20-1.8v26.8c-7-2.5-14-2-20 2-6-4-13-4.5-20-2z" fill="url(#hud-hide)" {...LINE} />
      <path d="M6.5 10c6.5-2 12.5-1.2 17.5 2.6V38c-5-3.5-11-4.2-17.5-2.4z" fill="url(#hud-page)" {...LINE} strokeWidth="1.1" />
      <path d="M41.5 10C35 8 29 8.8 24 12.6V38c5-3.5 11-4.2 17.5-2.4z" fill="url(#hud-page)" {...LINE} strokeWidth="1.1" />
      <path d="M10 16.3c3.7-.7 7 0 10 1.7M10 21c3.7-.7 7 0 10 1.7M10 25.7c3.7-.7 7 0 10 1.7M28 27.4c3-1.7 6.3-2.4 10-1.7M28 31.2c3-1.7 6.3-2.4 10-1.7" fill="none" stroke="#795532" strokeWidth="1.1" strokeLinecap="round" />
      <path d={khatam(33, 18.2, 4.6)} fill="none" stroke="#a37e40" strokeWidth="1" />
    </>
  ),
  tugasan: (
    <>
      <path d="M12 9h25v28.5a4.5 4.5 0 0 1-4.5 4.5H12z" fill="url(#hud-page)" {...LINE} strokeWidth="1.2" />
      <path d="M16.5 17h16M16.5 22h16M16.5 27h10" fill="none" stroke="#795532" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="30.5" cy="32" r="3.7" fill="url(#hud-green)" stroke="#0c2a23" strokeWidth="0.9" />
      <rect x="7" y="5.5" width="34" height="6.6" rx="3.3" fill="url(#hud-gold)" {...LINE} strokeWidth="1.2" />
      <rect x="7" y="37" width="28" height="6.6" rx="3.3" fill="url(#hud-gold)" {...LINE} strokeWidth="1.2" />
      <path d="M11 7.3v3M37 7.3v3M11 38.8v3M31 38.8v3" stroke="#5f4025" strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  tunggangan: (
    <>
      <path d="M25.5 3.5 29 9.2C37 11.5 42 19 42 29.5c0 5-.8 9.5-2 14H18.5c.3-6.5 1.9-10.5 5.3-14.6-3.3 1-6.3 2.8-9 5.5-1.6 1.6-4 1.5-5.4-.1L6.8 31.2c-1-1.2-1-2.7-.2-4C9.7 21.6 13 14 21.6 10z" fill="url(#hud-hide)" {...LINE} />
      <path d="M29 9.2C37 11.5 42 19 42 29.5c0 5-.8 9.5-2 14h-6.5c2-10.5 1.3-19.5-4.7-26.5-2-2.4-4.4-4.4-7.2-7z" fill="#2f1c11" />
      <circle cx="20.8" cy="18.3" r="1.5" fill="#f0dba8" />
      <path d="M13.2 21.5 19 28.7M21.5 10.2c2.8 4.6 4.3 10.5 3.2 18M8.5 28.8l3.3 2.6" {...GOLD} strokeWidth="1.7" />
    </>
  ),
}

/** One of the drawings above. */
export function Art({ of }: { of: keyof typeof ART }) {
  return ART[of]
}

/** The water skin; it fills with the water carried. */
export function Flask({ full }: { full: boolean }) {
  return (
    <>
      <path d="M15 13C7 17 4.5 9.5 11 6.5M33 13c8 4 10.5-3.5 4-6.5" {...GOLD} strokeWidth="1.8" />
      <path d="M20 9.5h8v4.3c7.3 2.6 12 8.7 12 16C40 38.2 33.3 43.5 24 43.5S8 38.2 8 29.8c0-7.3 4.7-13.4 12-16z" fill="url(#hud-hide)" {...LINE} />
      {full && <path d="M9.5 27.5c4.8-2.2 9.6 2.2 14.5 0s9.7-2.2 14.5 0c.2 8.7-5.8 14.2-14.5 14.2S9.3 36.2 9.5 27.5z" fill="url(#hud-green)" opacity="0.95" />}
      <path d="M12.5 24.5c3.5-5 7.5-7 11.5-7" fill="none" stroke="#e8cf96" strokeOpacity="0.6" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="18.5" y="4" width="11" height="6.5" rx="2" fill="url(#hud-gold)" {...LINE} strokeWidth="1.2" />
    </>
  )
}

/** A dinar: a beaded rim round a star, no writing on it. */
export function Dinar() {
  return (
    <svg className="dinar" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="url(#hud-coin)" stroke="#5f4025" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="19.3" fill="none" stroke="#6b4a22" strokeWidth="1.7" strokeDasharray="0.1 3.03" strokeLinecap="round" />
      <circle cx="24" cy="24" r="16.3" fill="none" stroke="#7d5a2a" strokeWidth="1" />
      <path d={khatam(24, 24, 13.5)} fill="none" stroke="#5f4025" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={khatam(24, 24, 7.2)} fill="#a37e40" stroke="#5f4025" strokeWidth="1" strokeLinejoin="round" />
      <circle cx="24" cy="24" r="2.2" fill="#f0dba8" />
      <path d="M9 17A17 17 0 0 1 22 6.5" fill="none" stroke="#fff6d8" strokeOpacity="0.75" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/** Sun, setting sun or crescent, by the hour in the city. */
export function Hour({ phase }: { phase: 'day' | 'dusk' | 'night' }) {
  if (phase === 'night')
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M31.5 6.5A18.5 18.5 0 1 0 42 32.8 15.5 15.5 0 0 1 31.5 6.5z" fill="url(#hud-gold)" />
        <path d={khatam(37, 16.5, 4.6)} fill="#f0dba8" />
      </svg>
    )
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8
    const r = i % 2 ? 18.5 : 22
    return `M${(24 + Math.cos(a) * 13.5).toFixed(1)} ${(24 + Math.sin(a) * 13.5).toFixed(1)}L${(24 + Math.cos(a) * r).toFixed(1)} ${(24 + Math.sin(a) * r).toFixed(1)}`
  }).join('')
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <g clipPath={phase === 'dusk' ? 'inset(0 0 40% 0)' : undefined}>
        <path d={rays} stroke="url(#hud-coin)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="24" cy="24" r="10.3" fill="url(#hud-coin)" stroke="#a37e40" strokeWidth="0.9" />
      </g>
      {phase === 'dusk' && <path d="M4 30.5h40M10 35.5h28M17 40.5h14" stroke="#c6a15b" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  )
}

/** The frame round the traveller's portrait: a star of two squares, a beaded gold ring. */
export function PortraitFrame() {
  return (
    <svg className="plate__frame" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="46" fill="none" stroke="#2b1a10" strokeWidth="8" />
      <circle cx="60" cy="60" r="49.5" fill="none" stroke="url(#hud-gold)" strokeWidth="2.6" />
      <circle cx="60" cy="60" r="46" fill="none" stroke="#c6a15b" strokeWidth="2.2" strokeDasharray="0.1 6.021" strokeLinecap="round" />
      <circle cx="60" cy="60" r="42.3" fill="none" stroke="url(#hud-gold)" strokeWidth="1.5" />
      {[45, 135, 225, 315].map((a) => (
        <g key={a} transform={`rotate(${a} 60 60) translate(60 10.5)`}>
          <path d={khatam(0, 0, 6.5)} fill="#123f35" stroke="url(#hud-gold)" strokeWidth="1.3" strokeLinejoin="round" />
        </g>
      ))}
    </svg>
  )
}

/** A rule with a star in its middle. */
export function Divider() {
  return (
    <svg className="hud-divider" viewBox="0 0 240 14" aria-hidden="true">
      <path d="M8 7h92M140 7h92" stroke="url(#hud-gold-line)" strokeWidth="1.2" />
      <path d="M100 7l4-3 4 3-4 3zM140 7l-4-3-4 3 4 3z" fill="#c6a15b" />
      <path d={khatam(120, 7, 6)} fill="#123f35" stroke="#c6a15b" strokeWidth="1.1" strokeLinejoin="round" />
      <defs>
        <linearGradient id="hud-gold-line" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="240" y2="0">
          <stop offset="0" stopColor="#c6a15b" stopOpacity="0" />
          <stop offset="0.4" stopColor="#c6a15b" />
          <stop offset="0.6" stopColor="#c6a15b" />
          <stop offset="1" stopColor="#c6a15b" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}
