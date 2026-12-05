import { Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatDuration } from '../../utils/format.js'

// Milliseconds left until endsAt, by the server's clock
function timeLeft(endsAt, clockOffset) {
  return Math.max(0, new Date(endsAt).getTime() - (Date.now() + clockOffset))
}

// Counts down to endsAt (set by the server) and calls onExpire once when it reaches zero.
// HUD look: Orbitron digits; amber in the last 5 minutes, red with a pulse in the last minute.
export default function CountdownTimer({ endsAt, clockOffset = 0, onExpire }) {
  const [remaining, setRemaining] = useState(() => timeLeft(endsAt, clockOffset))

  useEffect(() => {
    const tick = () => {
      const left = timeLeft(endsAt, clockOffset)
      setRemaining(left)
      if (left === 0) {
        clearInterval(id)
        onExpire?.()
      }
    }
    const id = setInterval(tick, 250)
    tick()
    return () => clearInterval(id)
  }, [endsAt, clockOffset, onExpire])

  const tone =
    remaining === 0
      ? 'border-hud-red/50 text-red-400'
      : remaining < 60_000
        ? 'border-hud-red/60 text-red-400 animate-pulse shadow-[0_0_20px_rgb(248_113_113/0.35)]'
        : remaining < 5 * 60_000
          ? 'border-hud-amber/50 text-amber-300 shadow-[0_0_16px_rgb(251_191_36/0.25)]'
          : 'border-hud-cyan/30 text-white shadow-glow-sm'

  return (
    <div className={`flex items-center gap-2 rounded-lg border bg-hud-950/60 px-3 py-1 ${tone}`} title="Time remaining">
      <Timer className="h-4 w-4 opacity-80" aria-hidden="true" />
      <span className="sr-only">Time</span>
      {/* Round up, so the timer shows 00:01 until the very last moment */}
      <span className="font-display text-2xl font-bold tracking-wider tabular-nums">{formatDuration(Math.ceil(remaining / 1000) * 1000)}</span>
    </div>
  )
}
