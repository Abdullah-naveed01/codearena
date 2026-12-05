import { useId } from 'react'

/*
  A glowing HUD sphere drawn with SVG + CSS (no 3D library): a pulsing core, a soft halo, and
  rotating rings with tick marks and arc segments. Rotation uses CSS transforms only (cheap) and
  stops when the user prefers reduced motion (see index.css).
  <HudOrb className="h-72 w-72">optional centre content</HudOrb>
  Size it with className (width = height); everything scales with it.
*/
const TICKS = Array.from({ length: 72 }, (_, i) => {
  const angle = (i / 72) * Math.PI * 2
  const long = i % 6 === 0
  const r1 = long ? 86 : 89
  return { x1: 100 + Math.cos(angle) * r1, y1: 100 + Math.sin(angle) * r1, x2: 100 + Math.cos(angle) * 93, y2: 100 + Math.sin(angle) * 93, long }
})

// An arc on a circle of radius r from startDeg to endDeg, as an SVG path
function arc(r, startDeg, endDeg) {
  const point = (deg) => {
    const a = ((deg - 90) * Math.PI) / 180
    return `${100 + r * Math.cos(a)} ${100 + r * Math.sin(a)}`
  }
  const large = endDeg - startDeg > 180 ? 1 : 0
  return `M ${point(startDeg)} A ${r} ${r} 0 ${large} 1 ${point(endDeg)}`
}

export default function HudOrb({ className = 'h-64 w-64', children }) {
  const id = useId().replace(/:/g, '')
  const core = `orb-core-${id}`
  const shine = `orb-shine-${id}`

  return (
    <div className={`relative shrink-0 ${className}`} aria-hidden={children ? undefined : 'true'}>
      {/* Soft halo */}
      <div className="absolute inset-[-12%] rounded-full bg-[radial-gradient(circle,rgb(34_211_238/0.28)_0%,rgb(34_211_238/0.08)_45%,transparent_70%)] blur-xl animate-hud-pulse" />

      {/* Outer ring: tick marks, slow rotation */}
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-hud-spin" aria-hidden="true">
        <circle cx="100" cy="100" r="96" fill="none" stroke="rgb(34 211 238 / 0.25)" strokeWidth="0.6" />
        {TICKS.map((t, i) => (
          <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={`rgb(34 211 238 / ${t.long ? 0.8 : 0.35})`} strokeWidth={t.long ? 1.2 : 0.6} />
        ))}
      </svg>

      {/* Middle ring: arc segments, rotating the other way */}
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-hud-spin-reverse" aria-hidden="true">
        <path d={arc(78, 10, 80)} fill="none" stroke="var(--color-hud-cyan)" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
        <path d={arc(78, 130, 165)} fill="none" stroke="var(--color-hud-cyan)" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        <path d={arc(78, 200, 300)} fill="none" stroke="var(--color-hud-cyan)" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
        <circle cx="100" cy="100" r="72" fill="none" stroke="rgb(34 211 238 / 0.3)" strokeWidth="0.5" strokeDasharray="2 4" />
      </svg>

      {/* Core sphere, pulsing */}
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full animate-hud-pulse" aria-hidden="true">
        <defs>
          <radialGradient id={core} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#22d3ee" stopOpacity="0.75" />
            <stop offset="75%" stopColor="#0e7490" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0a1628" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={shine} cx="38%" cy="32%" r="35%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="60" fill={`url(#${core})`} />
        <circle cx="100" cy="100" r="60" fill={`url(#${shine})`} />
        <circle cx="100" cy="100" r="46" fill="none" stroke="rgb(165 243 252 / 0.35)" strokeWidth="0.6" />
        <ellipse cx="100" cy="100" rx="60" ry="18" fill="none" stroke="rgb(165 243 252 / 0.25)" strokeWidth="0.6" />
        <ellipse cx="100" cy="100" rx="18" ry="60" fill="none" stroke="rgb(165 243 252 / 0.2)" strokeWidth="0.6" />
      </svg>

      {children && <div className="absolute inset-0 flex items-center justify-center">{children}</div>}
    </div>
  )
}
