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
  const tone = counts.total >= 5 ? 'bg-red-500/20 text-red-300' : 'bg-orange-500/15 text-orange-300'
  return (
    <span
      title={describeCounts(counts)}
      aria-label={`${counts.total} suspicious events: ${describeCounts(counts)}`}
      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium tabular-nums ${tone}`}
    >
      ⚠ {counts.total}
    </span>
  )
}
