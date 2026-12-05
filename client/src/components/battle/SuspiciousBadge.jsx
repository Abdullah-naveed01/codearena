import { AlertTriangle } from 'lucide-react'
import { describeCounts } from '../../constants/anticheat.js'

// A player's suspicious-activity count (M12), with the breakdown on hover. Host view and Results.
export default function SuspiciousBadge({ counts }) {
  if (!counts?.total) {
    return (
      <span className="text-slate-500" title="No suspicious activity">
        0
      </span>
    )
  }
  const tone =
    counts.total >= 5
      ? 'border-hud-red/50 bg-hud-red/15 text-red-300 shadow-[0_0_10px_rgb(248_113_113/0.3)]'
      : 'border-hud-amber/40 bg-hud-amber/10 text-amber-300'
  return (
    <span
      title={describeCounts(counts)}
      aria-label={`${counts.total} suspicious events: ${describeCounts(counts)}`}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums ${tone}`}
    >
      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      {counts.total}
    </span>
  )
}
