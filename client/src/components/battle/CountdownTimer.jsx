import { useEffect, useState } from 'react'
import { formatDuration } from '../../utils/format.js'

// Milliseconds left until endsAt, by the server's clock
function timeLeft(endsAt, clockOffset) {
  return Math.max(0, new Date(endsAt).getTime() - (Date.now() + clockOffset))
}

// Counts down to endsAt (set by the server) and calls onExpire once when it reaches zero.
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

  const color =
    remaining === 0
      ? 'text-red-400'
      : remaining < 60_000
        ? 'text-red-400 animate-pulse'
        : remaining < 5 * 60_000
          ? 'text-yellow-400'
          : 'text-white'

  return (
    <div className="flex items-center gap-2" title="Time remaining">
      <span className="text-xs uppercase tracking-wide text-slate-500">Time</span>
      {/* Round up, so the timer shows 00:01 until the very last moment */}
      <span className={`font-mono text-2xl font-bold tabular-nums ${color}`}>
        {formatDuration(Math.ceil(remaining / 1000) * 1000)}
      </span>
    </div>
  )
}
