import { Trophy } from 'lucide-react'
import { PLAYER_STATUS } from '../../constants/battle.js'
import { formatDuration } from '../../utils/format.js'

const RANK_STYLES = {
  1: 'text-amber-300 drop-shadow-[0_0_6px_rgb(251_191_36/0.7)]',
  2: 'text-slate-200 drop-shadow-[0_0_6px_rgb(226_232_240/0.5)]',
  3: 'text-orange-300 drop-shadow-[0_0_6px_rgb(253_186_116/0.5)]',
}

// The live ranking, updated by the server after every submission. Each player's best submission counts:
// most tests passed first; ties go to whoever reached that score first.
// large: the bigger version shown once the player has finished (solved, or out of attempts).
// A row flashes briefly when its rank, score or status changes (CSS only).
export default function Leaderboard({ leaderboard, meId, maxAttempts, large = false }) {
  return (
    <div className="flex h-full flex-col">
      <h2
        className={`flex items-center gap-2 border-b border-hud-cyan/15 px-4 py-2.5 font-display font-semibold uppercase tracking-[0.15em] text-hud-cyan-soft ${
          large ? 'text-sm' : 'text-xs'
        }`}
      >
        <Trophy className="h-4 w-4" aria-hidden="true" />
        Live leaderboard
      </h2>
      {leaderboard.length === 0 ? (
        <p className="p-4 text-sm text-slate-400">No players.</p>
      ) : (
        <ol className="flex-1 divide-y divide-hud-cyan/[0.07] overflow-y-auto">
          {leaderboard.map((p) => {
            const status = PLAYER_STATUS[p.status]
            return (
              <li key={p.userId} className={p.userId === meId ? 'bg-hud-cyan/[0.08] shadow-[inset_2px_0_0_var(--color-hud-cyan)]' : ''}>
                {/* Keyed on what changes, so the flash replays on every change */}
                <div key={`${p.rank}-${p.passed}-${p.status}`} className={`hud-flash px-4 ${large ? 'py-3.5 text-base' : 'py-2.5 text-sm'}`}>
                  <div className="flex items-center gap-2">
                    <span className={`shrink-0 font-display font-bold ${RANK_STYLES[p.rank] ?? 'text-slate-400'} ${large ? 'w-10 text-lg' : 'w-7 text-xs'}`}>
                      #{p.rank}
                    </span>
                    <span
                      title={p.online ? 'Online' : 'Offline'}
                      className={`h-2 w-2 shrink-0 rounded-full ${p.online ? 'bg-hud-green shadow-[0_0_6px_rgb(52_211_153)]' : 'bg-slate-600'}`}
                    />
                    <span className={`truncate text-white ${large ? 'font-medium' : ''}`}>
                      {/* A new tab, so opening a profile does not leave the battle */}
                      <a
                        href={`/profile/${p.userId}`}
                        target="_blank"
                        rel="noreferrer"
                        title="Open profile in a new tab"
                        className="hover:text-hud-cyan-soft hover:underline"
                      >
                        {p.name}
                      </a>
                      {p.userId === meId && <span className="font-normal text-slate-400"> (you)</span>}
                    </span>
                    {large && (
                      <span className="ml-auto font-display font-semibold text-white tabular-nums">
                        {p.passed}/{p.total}
                      </span>
                    )}
                  </div>
                  <div className={`mt-1 flex items-center justify-between gap-2 ${large ? 'ml-12' : 'ml-9'}`}>
                    <span className={`rounded px-1.5 py-0.5 text-xs ${status.className}`}>{status.label}</span>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {!large && (
                        <span className="font-medium text-white">
                          {p.passed}/{p.total}
                          {' · '}
                        </span>
                      )}
                      {p.timeTakenMs !== null && <>{formatDuration(p.timeTakenMs)} · </>}
                      {p.attempts}/{maxAttempts} attempts
                    </span>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
