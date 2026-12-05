import { useRef } from 'react'
import AnimatedNumber from './AnimatedNumber.jsx'
import useInViewOnce from './useInViewOnce.js'

/*
  Animated circular progress, e.g. <StatRing value={7} max={10} label="Solved" />
  The ring fills (CSS transition) when it scrolls into view; the number in the middle counts up.
  tone: 'cyan' | 'green' | 'amber' | 'red'; size in px; children replaces the number in the middle.
  Reduced motion: index.css turns transitions off, so the ring is simply drawn full.
*/
const STROKES = { cyan: 'var(--color-hud-cyan)', green: 'var(--color-hud-green)', amber: 'var(--color-hud-amber)', red: 'var(--color-hud-red)' }

export default function StatRing({ value, max = 100, size = 112, thickness = 8, tone = 'cyan', label, suffix = '', children }) {
  const ref = useRef(null)
  const inView = useInViewOnce(ref)
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const fraction = max > 0 && Number.isFinite(value) ? Math.min(Math.max(value / max, 0), 1) : 0
  const color = STROKES[tone] ?? STROKES.cyan

  return (
    <div ref={ref} className="inline-flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgb(34 211 238 / 0.12)" strokeWidth={thickness} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={thickness}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={inView ? circumference * (1 - fraction) : circumference}
            className="hud-ring-arc"
            style={{ filter: `drop-shadow(0 0 5px ${color})` }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center font-display text-xl font-semibold text-white">
          {children ?? (
            <>
              <AnimatedNumber value={value} />
              {suffix}
            </>
          )}
        </div>
      </div>
      {label && <span className="text-center text-xs uppercase tracking-widest text-slate-300">{label}</span>}
    </div>
  )
}
