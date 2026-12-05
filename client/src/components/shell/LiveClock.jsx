import { useEffect, useState } from 'react'

// The local time and date in the top bar (display only; re-renders only itself once a second)
export default function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="hidden flex-col items-center leading-tight md:flex" aria-hidden="true">
      <span className="font-display text-sm font-semibold tracking-[0.2em] text-hud-cyan-soft tabular-nums">
        {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
      <span className="text-[10px] uppercase tracking-[0.25em] text-slate-400">
        {now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
      </span>
    </div>
  )
}
