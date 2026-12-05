import { Activity, ClipboardPaste, Copy, EyeOff, ShieldAlert } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ACTIVITY_TYPES, FLAG_STATUS } from '../../constants/anticheat.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { formatDuration } from '../../utils/format.js'
import Alert from '../hud/Alert.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import SimilarityBar from '../hud/SimilarityBar.jsx'

const TIMELINE_SHOWN = 15

const EVENT_ICONS = { tab_switch: Copy, window_blur: EyeOff, paste: ClipboardPaste }

/*
  "Integrity" section of the host view and Results (M12), for the host and admins:
  the suspicious-activity timeline (as an event feed) and the plagiarism check's similar pairs.
  report: from useAntiCheatReport. startedAt: battle start, to show "12:30 into the battle".
  ended: the battle is over (the plagiarism check only runs then).
*/
export default function IntegrityPanel({ report, error, startedAt, ended, isAdmin = false }) {
  const [showAll, setShowAll] = useState(false)

  if (error) return <Alert tone="danger">{error}</Alert>
  if (!report) return null

  const events = showAll ? report.timeline : report.timeline.slice(0, TIMELINE_SHOWN)
  const intoBattle = (at) => formatDuration(new Date(at) - new Date(startedAt))

  return (
    <GlassPanel as="section" className="space-y-6 p-6">
      <div>
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-white">
          <ShieldAlert className="h-5 w-5 text-hud-amber" aria-hidden="true" />
          Integrity
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Only you can see this. Tab switches, leaving the window and pastes from outside the editor are recorded during the
          battle; they are hints to look into, not proof of cheating.
        </p>
      </div>

      {/* Plagiarism */}
      <div>
        <h3 className="hud-label mb-2 !text-hud-cyan-soft">Similar code</h3>
        {!ended ? (
          <p className="text-sm text-slate-400">Submissions are compared when the battle ends.</p>
        ) : !report.plagiarismCheckedAt ? (
          <p className="text-sm text-slate-400">Comparing submissions...</p>
        ) : report.plagiarism.length === 0 ? (
          <p className="text-sm text-slate-400">No similar submissions found (pairs at 80% or more are flagged).</p>
        ) : (
          <ul className="space-y-2">
            {report.plagiarism.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-hud-red/20 bg-hud-950/60 px-4 py-2.5 text-sm">
                <SimilarityBar value={f.similarity} label={`${f.similarity}% similar`} />
                <span className="text-white">
                  {f.playerA.name} &amp; {f.playerB.name}
                </span>
                <span className="text-slate-400">{LANGUAGE_LABELS[f.language] ?? f.language}</span>
                <span className={`rounded px-2 py-0.5 text-xs ${FLAG_STATUS[f.status].className}`}>{FLAG_STATUS[f.status].label}</span>
                {isAdmin && (
                  <Link to={`/admin?tab=reports&flag=${f.id}`} className="ml-auto text-hud-cyan-soft hover:underline">
                    Compare code
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Activity: HUD event feed */}
      <div>
        <h3 className="hud-label mb-2 !text-hud-cyan-soft">Suspicious activity</h3>
        {report.timeline.length === 0 ? (
          <p className="text-sm text-slate-400">Nothing recorded.</p>
        ) : (
          <>
            <ol className="relative space-y-1 border-l border-hud-amber/25 pl-5 font-mono text-[13px]">
              {events.map((e) => {
                const Icon = EVENT_ICONS[e.type] ?? Activity
                return (
                  <li key={e.id} className="relative flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded px-2 py-1.5 hover:bg-hud-amber/5">
                    <span aria-hidden="true" className="absolute -left-[25px] top-2.5 h-2 w-2 rounded-full bg-hud-amber shadow-[0_0_6px_rgb(251_191_36)]" />
                    <span className="tabular-nums text-slate-400">{new Date(e.at).toLocaleTimeString()}</span>
                    <span className="tabular-nums text-hud-cyan-soft" title="Into the battle">
                      +{intoBattle(e.at)}
                    </span>
                    <span className="font-sans font-medium text-white">{e.name}</span>
                    <span className="inline-flex items-center gap-1.5 font-sans text-amber-200">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {ACTIVITY_TYPES[e.type]?.label ?? e.type}
                      {e.type === 'paste' && e.chars !== null && (
                        <span className="text-slate-400">
                          {' '}
                          ({e.chars} characters, {e.lines} {e.lines === 1 ? 'line' : 'lines'})
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>
            {report.timeline.length > TIMELINE_SHOWN && (
              <button onClick={() => setShowAll((v) => !v)} className="mt-2 text-sm text-hud-cyan-soft hover:underline">
                {showAll ? 'Show less' : `Show all ${report.timeline.length} events`}
              </button>
            )}
          </>
        )}
      </div>
    </GlassPanel>
  )
}
