// "mm:ss" (or "h:mm:ss") for a duration in milliseconds
export function formatDuration(ms) {
  if (ms === null || ms === undefined) return '—'
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const mmss = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  return hours ? `${hours}:${mmss}` : mmss
}

// +12, -8 or ±0
export function formatRatingChange(change) {
  if (change === null || change === undefined) return '—'
  if (change === 0) return '±0'
  return change > 0 ? `+${change}` : String(change)
}

export function ratingChangeColor(change) {
  if (!change) return 'text-slate-400'
  return change > 0 ? 'text-green-400' : 'text-red-400'
}

// A 'YYYY-MM-DD' UTC day as "Dec 5" (admin stats, M12)
export function formatUtcDay(date, options = { month: 'short', day: 'numeric' }) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(undefined, { ...options, timeZone: 'UTC' })
}
