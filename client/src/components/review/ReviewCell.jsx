import { Loader2, RotateCcw, Sparkles } from 'lucide-react'

// One player's AI review in a results table (M9). state: see reviewState()
export default function ReviewCell({ state, onOpen, onRetry, retrying = false }) {
  if (state === 'none') return <span className="text-slate-500">No submission</span>
  if (state === 'missing') return <span className="text-slate-500">—</span>
  if (state === 'loading') {
    return (
      <span className="inline-flex items-center gap-1.5 text-slate-400">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-hud-cyan" aria-hidden="true" />
        <span className="animate-pulse">Review loading...</span>
      </span>
    )
  }
  if (state === 'failed') {
    return (
      <span className="flex items-center gap-2">
        <span className="text-slate-400">Review not available</span>
        {onRetry && (
          <button
            onClick={onRetry}
            disabled={retrying}
            className="inline-flex items-center gap-1 rounded-md border border-hud-cyan/40 px-2 py-0.5 text-xs text-hud-cyan-soft hover:bg-hud-cyan/10 disabled:opacity-50"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            {retrying ? 'Trying...' : 'Try again'}
          </button>
        )}
      </span>
    )
  }
  return (
    <button
      onClick={onOpen}
      className="inline-flex items-center gap-1.5 rounded-lg border border-hud-cyan/40 bg-hud-cyan/5 px-3 py-1 text-hud-cyan-soft transition-all hover:bg-hud-cyan/15 hover:shadow-glow-sm"
    >
      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
      View AI Review
    </button>
  )
}
