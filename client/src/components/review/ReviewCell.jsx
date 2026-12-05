// One player's AI review in a results table (M9). state: see reviewState()
export default function ReviewCell({ state, onOpen, onRetry, retrying = false }) {
  if (state === 'none') return <span className="text-slate-500">No submission</span>
  if (state === 'missing') return <span className="text-slate-500">—</span>
  if (state === 'loading') return <span className="animate-pulse text-slate-400">Review loading...</span>
  if (state === 'failed') {
    return (
      <span className="flex items-center gap-2">
        <span className="text-slate-400">Review not available</span>
        {onRetry && (
          <button
            onClick={onRetry}
            disabled={retrying}
            className="rounded-md border border-indigo-500/50 px-2 py-0.5 text-xs text-indigo-300 hover:bg-indigo-500/15 disabled:opacity-50"
          >
            {retrying ? 'Trying...' : 'Try again'}
          </button>
        )}
      </span>
    )
  }
  return (
    <button onClick={onOpen} className="rounded-md border border-indigo-500/50 px-3 py-1 text-indigo-300 hover:bg-indigo-500/15">
      ✨ View AI Review
    </button>
  )
}
