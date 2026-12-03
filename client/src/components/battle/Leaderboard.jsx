import { PLAYER_STATUS } from '../../constants/battle.js'
import { formatDuration } from '../../utils/format.js'

// The live ranking shown next to the editor. Updated by the server after every submission.
// Ranking: most tests passed first; ties go to whoever reached that score first.
export default function Leaderboard({ leaderboard, meId }) {
  return (
    <div className="h-full flex flex-col">
      <h2 className="px-4 py-3 text-sm font-semibold uppercase tracking-wide text-slate-400 border-b border-slate-700">
        Leaderboard
      </h2>
      {leaderboard.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">No players.</p>
      ) : (
        <ol className="flex-1 overflow-y-auto divide-y divide-slate-700/60">
          {leaderboard.map((p) => {
            const status = PLAYER_STATUS[p.status]
            return (
              <li key={p.userId} className={`px-4 py-2.5 text-sm ${p.userId === meId ? 'bg-indigo-500/10' : ''}`}>
                <div className="flex items-center gap-2">
                  <span className="w-6 shrink-0 font-mono text-slate-400">#{p.rank}</span>
                  <span
                    title={p.online ? 'Online' : 'Offline'}
                    className={`h-2 w-2 shrink-0 rounded-full ${p.online ? 'bg-green-400' : 'bg-slate-600'}`}
                  />
                  <span className="truncate text-white">
                    {p.name}
                    {p.userId === meId && <span className="text-slate-400"> (you)</span>}
                  </span>
                </div>
                <div className="mt-1 ml-8 flex items-center justify-between gap-2">
                  <span className={`rounded px-1.5 py-0.5 text-xs ${status.className}`}>{status.label}</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    <span className="text-white font-medium">
                      {p.passed}/{p.total}
                    </span>
                    {p.timeTakenMs !== null && <> · {formatDuration(p.timeTakenMs)}</>}
                  </span>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
