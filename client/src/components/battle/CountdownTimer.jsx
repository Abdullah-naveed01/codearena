import { useEffect, useState } from 'react'

// Milliseconds left until endsAt, using the server's clock.
// clockOffset = server time - this computer's time (measured when the room was loaded).
function timeLeft(endsAt, clockOffset) {
  return Math.max(0, new Date(endsAt).getTime() - (Date.now() + clockOffset))
}

function format(ms) {
  const totalSeconds = Math.ceil(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

// Counts down to endsAt and calls onExpire once when it reaches zero.
// serverTime: the server's clock when the room data was sent. Comparing it with our clock
// once, on mount, keeps every player's timer in sync even if a computer's clock is wrong.
export default function CountdownTimer({ endsAt, serverTime, onExpire }) {
  const [clockOffset] = useState(() => (serverTime ? new Date(serverTime).getTime() - Date.now() : 0))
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
      <span className={`font-mono text-2xl font-bold tabular-nums ${color}`}>{format(remaining)}</span>
    </div>
  )
}
