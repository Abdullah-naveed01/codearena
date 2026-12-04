import { PLAYER_STATUS } from '../../constants/battle.js'
import { formatDuration } from '../../utils/format.js'

// The live ranking, updated by the server after every submission. Each player's best submission counts:
// most tests passed first; ties go to whoever reached that score first.
// large: the bigger version shown once the player has finished (solved, or out of attempts).
export default function Leaderboard({ leaderboard, meId, maxAttempts, large = false }) {
  return (
    <div className="h-full flex flex-col">
      <h2
        className={`px-4 py-3 font-semibold uppercase tracking-wide text-slate-400 border-b border-slate-700 ${
          large ? 'text-base' : 'text-sm'
        }`}
      >
        Live leaderboard
      </h2>
      {leaderboard.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">No players.</p>
      ) : (
        <ol className="flex-1 overflow-y-auto divide-y divide-slate-700/60">
          {leaderboard.map((p) => {
            const status = PLAYER_STATUS[p.status]
            return (
              <li
                key={p.userId}
                className={`px-4 ${large ? 'py-3.5 text-base' : 'py-2.5 text-sm'} ${
                  p.userId === meId ? 'bg-indigo-500/10' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className={`shrink-0 font-mono text-slate-400 ${large ? 'w-10 text-lg' : 'w-6'}`}>
                    #{p.rank}
                  </span>
                  <span
                    title={p.online ? 'Online' : 'Offline'}
                    className={`h-2 w-2 shrink-0 rounded-full ${p.online ? 'bg-green-400' : 'bg-slate-600'}`}
                  />
                  <span className={`truncate text-white ${large ? 'font-medium' : ''}`}>
                    {/* A new tab, so opening a profile does not leave the battle */}
                    <a
                      href={`/profile/${p.userId}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Open profile in a new tab"
                      className="hover:text-indigo-300 hover:underline"
                    >
                      {p.name}
                    </a>
                    {p.userId === meId && <span className="text-slate-400 font-normal"> (you)</span>}
                  </span>
                  {large && (
                    <span className="ml-auto text-white font-semibold tabular-nums">
                      {p.passed}/{p.total}
                    </span>
                  )}
                </div>
                <div className={`mt-1 flex items-center justify-between gap-2 ${large ? 'ml-12' : 'ml-8'}`}>
                  <span className={`rounded px-1.5 py-0.5 text-xs ${status.className}`}>{status.label}</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {!large && (
                      <span className="text-white font-medium">
                        {p.passed}/{p.total}
                        {' · '}
                      </span>
                    )}
                    {p.timeTakenMs !== null && <>{formatDuration(p.timeTakenMs)} · </>}
                    {p.attempts}/{maxAttempts} attempts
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
