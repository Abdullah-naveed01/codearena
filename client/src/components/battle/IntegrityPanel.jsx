import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ACTIVITY_TYPES, FLAG_STATUS } from '../../constants/anticheat.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { formatDuration } from '../../utils/format.js'

const TIMELINE_SHOWN = 15

/*
  "Integrity" section of the host view and Results (M12), for the host and admins:
  the suspicious-activity timeline and the plagiarism check's similar pairs.
  report: from useAntiCheatReport. startedAt: battle start, to show "12:30 into the battle".
  ended: the battle is over (the plagiarism check only runs then).
*/
export default function IntegrityPanel({ report, error, startedAt, ended, isAdmin = false }) {
  const [showAll, setShowAll] = useState(false)

  if (error) return <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-300">{error}</p>
  if (!report) return null

  const events = showAll ? report.timeline : report.timeline.slice(0, TIMELINE_SHOWN)
  const intoBattle = (at) => formatDuration(new Date(at) - new Date(startedAt))

  return (
    <section className="space-y-4 rounded-xl bg-slate-800 p-6 shadow-lg">
      <div>
        <h2 className="text-lg font-semibold text-white">Integrity</h2>
        <p className="text-xs text-slate-500">
          Only you can see this. Tab switches, leaving the window and pastes from outside the editor are recorded during the
          battle; they are hints to look into, not proof of cheating.
        </p>
      </div>

      {/* Plagiarism */}
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Similar code</h3>
        {!ended ? (
          <p className="text-sm text-slate-400">Submissions are compared when the battle ends.</p>
        ) : !report.plagiarismCheckedAt ? (
          <p className="text-sm text-slate-400">Comparing submissions...</p>
        ) : report.plagiarism.length === 0 ? (
          <p className="text-sm text-slate-400">No similar submissions found (pairs at 80% or more are flagged).</p>
        ) : (
          <ul className="space-y-2">
            {report.plagiarism.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-3 rounded-md bg-slate-900 px-4 py-2 text-sm">
                <span className="font-semibold tabular-nums text-red-300">{f.similarity}% similar</span>
                <span className="text-white">
                  {f.playerA.name} &amp; {f.playerB.name}
                </span>
                <span className="text-slate-400">{LANGUAGE_LABELS[f.language] ?? f.language}</span>
                <span className={`rounded px-2 py-0.5 text-xs ${FLAG_STATUS[f.status].className}`}>{FLAG_STATUS[f.status].label}</span>
                {isAdmin && (
                  <Link to={`/admin?tab=reports&flag=${f.id}`} className="ml-auto text-indigo-400 hover:underline">
                    Compare code
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Activity timeline */}
      <div>
        <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Suspicious activity</h3>
        {report.timeline.length === 0 ? (
          <p className="text-sm text-slate-400">Nothing recorded.</p>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-1 pr-4">Time</th>
                  <th className="py-1 pr-4">Into battle</th>
                  <th className="py-1 pr-4">Player</th>
                  <th className="py-1">Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {events.map((e) => (
                  <tr key={e.id}>
                    <td className="py-1.5 pr-4 tabular-nums text-slate-400">{new Date(e.at).toLocaleTimeString()}</td>
                    <td className="py-1.5 pr-4 tabular-nums text-slate-400">{intoBattle(e.at)}</td>
                    <td className="py-1.5 pr-4 text-white">{e.name}</td>
                    <td className="py-1.5 text-slate-300">
                      {ACTIVITY_TYPES[e.type]?.label ?? e.type}
                      {e.type === 'paste' && e.chars !== null && (
                        <span className="text-slate-500">
                          {' '}
                          ({e.chars} characters, {e.lines} {e.lines === 1 ? 'line' : 'lines'})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {report.timeline.length > TIMELINE_SHOWN && (
              <button onClick={() => setShowAll((v) => !v)} className="mt-2 text-sm text-indigo-400 hover:underline">
                {showAll ? 'Show less' : `Show all ${report.timeline.length} events`}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}
