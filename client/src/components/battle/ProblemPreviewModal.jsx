import { useEffect, useState } from 'react'
import ProblemPanel from './ProblemPanel.jsx'

// Shown while the problem is on its way. ai: the AI is writing one (at most about 20 s, then the server
// shows a saved problem instead); otherwise it is a saved problem or one from the ready pool (instant).
function Loading({ ai }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <div className="h-10 w-10 rounded-full border-4 border-slate-600 border-t-indigo-400 animate-spin" />
      <p className="text-white font-medium">
        {ai ? 'Getting a new AI problem and checking its test cases...' : 'Getting the problem...'}
      </p>
      {ai && (
        <p className="text-sm text-slate-400">
          Instant when one is ready in the pool. Otherwise at most about 20 seconds ({seconds} s): if the AI is
          slower, a saved problem is shown. Players cannot see the problem yet.
        </p>
      )}
    </div>
  )
}

const BADGES = {
  ai: { label: 'AI generated', className: 'bg-indigo-500/15 text-indigo-300' },
  fallback: { label: 'Saved problem', className: 'bg-yellow-500/15 text-yellow-300' },
  bank: { label: 'From problem bank', className: 'bg-slate-700 text-slate-300' },
}

/*
  The host's problem preview, before the battle starts (M4).
  preview: { problem, hiddenTestCount, origin ('ai' | 'bank'), notice } from POST /api/rooms/:code/problem/preview
  loading: null, 'open' (the room's problem), 'ai' (Regenerate) or 'bank' (another saved problem)
  aiRoom: the room's problem source is "New AI problem"
*/
export default function ProblemPreviewModal({
  preview,
  loading,
  aiRoom,
  starting,
  error,
  onUse,
  onRegenerate,
  onOtherSaved,
  onClose,
}) {
  const busy = Boolean(loading) || starting
  // Reopening refreshes quietly: the problem already shown stays until the answer comes
  const showLoading = loading && (!preview || loading !== 'open')
  const badge = preview && BADGES[preview.origin === 'ai' ? 'ai' : preview.notice ? 'fallback' : 'bank']

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl bg-slate-800 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-700 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Problem preview</h2>
            <p className="text-xs text-slate-400">Only you can see this. Players see the problem when the battle starts.</p>
          </div>
          {badge && !showLoading && (
            <span className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${badge.className}`}>{badge.label}</span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {showLoading ? (
            <Loading ai={loading === 'ai' || (loading === 'open' && aiRoom)} />
          ) : !preview ? (
            <p className="px-6 py-16 text-center text-slate-400">No problem yet. Click Regenerate to try again.</p>
          ) : (
            <>
              {preview.notice && (
                <p className="mx-6 mt-4 rounded-md border border-yellow-500/40 bg-yellow-500/15 px-4 py-2 text-sm text-yellow-200">
                  {preview.notice}
                </p>
              )}
              <ProblemPanel problem={preview.problem} />
              <p className="px-6 pb-4 text-sm text-slate-400">
                + {preview.hiddenTestCount} hidden test cases, checked by running a reference solution. They stay on the
                server.
              </p>
            </>
          )}
        </div>

        {error && <p className="mx-6 mb-2 text-sm text-red-300">{error}</p>}

        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-700 px-6 py-4">
          <button
            onClick={onClose}
            disabled={starting}
            className="rounded-md border border-slate-600 px-4 py-2 text-slate-300 hover:bg-slate-700 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onOtherSaved}
            disabled={busy}
            title="Another tested problem from the problem bank, at once"
            className="rounded-md border border-slate-500 px-4 py-2 text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          >
            Other saved problem
          </button>
          <button
            onClick={onRegenerate}
            disabled={busy}
            title="A new AI problem"
            className="rounded-md border border-indigo-500/60 px-4 py-2 text-indigo-300 hover:bg-indigo-500/15 disabled:opacity-50"
          >
            Regenerate
          </button>
          <button
            onClick={onUse}
            disabled={busy || !preview}
            className="rounded-md bg-green-600 px-5 py-2 font-medium text-white hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {starting ? 'Starting...' : 'Use this problem'}
          </button>
        </div>
      </div>
    </div>
  )
}
