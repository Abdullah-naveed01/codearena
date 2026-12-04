import { useCallback, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import useBattle from '../../hooks/useBattle.js'
import api, { parseApiError } from '../../api/client.js'
import { PLAYER_STATUS } from '../../constants/battle.js'
import { VERDICTS } from '../../constants/verdicts.js'
import { formatDuration } from '../../utils/format.js'
import CountdownTimer from '../../components/battle/CountdownTimer.jsx'

// What the host sees during the battle: every player's live status and score, with kick and end buttons
export default function HostView() {
  const { code: rawCode } = useParams()
  const roomCode = rawCode.toUpperCase()
  const { user } = useAuth()
  const { battle, clockOffset, error, notice } = useBattle(roomCode)
  const [actionError, setActionError] = useState('')
  const [ending, setEnding] = useState(false)
  const [expired, setExpired] = useState(false) // the timer reached zero
  const handleExpire = useCallback(() => setExpired(true), [])

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <p className="text-red-300 bg-red-500/15 border border-red-500/40 rounded-md px-4 py-3">{error}</p>
        <Link to="/dashboard" className="inline-block mt-6 text-indigo-400 hover:underline">
          Back to dashboard
        </Link>
      </div>
    )
  }
  if (!battle) {
    return <p className="text-center text-slate-400 mt-20">Loading battle...</p>
  }
  // Players have the arena instead
  if (battle.hostId !== user.id) {
    return <Navigate to={`/rooms/${roomCode}/battle`} replace />
  }

  const live = battle.status === 'live' && !expired
  const players = battle.leaderboard
  const count = (status) => players.filter((p) => p.status === status).length

  const endBattle = async () => {
    if (!window.confirm('End the battle now for everyone? Their latest code will be submitted.')) return
    setEnding(true)
    try {
      await api.post(`/rooms/${roomCode}/end`)
    } catch (err) {
      setActionError(parseApiError(err).message)
    } finally {
      setEnding(false)
    }
  }

  const kick = async (player) => {
    if (!window.confirm(`Remove ${player.name} from the battle? They will not appear in the results.`)) return
    try {
      await api.post(`/rooms/${roomCode}/kick`, { userId: player.userId })
    } catch (err) {
      setActionError(parseApiError(err).message)
    }
  }

  const banner =
    actionError ||
    notice ||
    (battle.endReason === 'all_finished' && 'Every player has finished! The results will open in a moment.') ||
    (battle.status === 'finishing' && 'Judging the final submissions... the results will open in a moment.') ||
    (!live && 'Time is up. Waiting a few seconds for the last submissions...')

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-6">
      {banner && (
        <div className="rounded-md bg-yellow-500/15 border border-yellow-500/40 px-4 py-3 text-yellow-200">{banner}</div>
      )}

      <div className="bg-slate-800 rounded-xl p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Host view · Room {battle.code}</p>
          <h1 className="text-2xl font-bold text-white">{battle.problem.title}</h1>
          <p className="text-sm text-slate-400 mt-1">
            {players.length} players · {count('accepted')} accepted · {count('submitted')} submitted · {count('out_of_attempts')} out of attempts ·{' '}
            {count('coding')} still coding
          </p>
        </div>
        <div className="flex items-center gap-6">
          <CountdownTimer endsAt={battle.endsAt} clockOffset={clockOffset} onExpire={handleExpire} />
          <button
            onClick={endBattle}
            disabled={!live || ending}
            className="rounded-md bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2 font-medium text-white"
          >
            {ending ? 'Ending...' : 'End Battle'}
          </button>
        </div>
      </div>

      <div className="bg-slate-800 rounded-xl shadow-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-700">
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">Player</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Tests passed</th>
              <th className="px-4 py-3">Best verdict</th>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/60">
            {players.map((p) => (
              <tr key={p.userId}>
                <td className="px-4 py-3 font-mono text-slate-400">#{p.rank}</td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-2">
                    <span
                      title={p.online ? 'In the battle' : 'Not connected'}
                      className={`h-2.5 w-2.5 rounded-full ${p.online ? 'bg-green-400' : 'bg-slate-600'}`}
                    />
                    {/* A new tab, so the host view stays open during the battle */}
                    <a
                      href={`/profile/${p.userId}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Open profile in a new tab"
                      className="text-white hover:text-indigo-300 hover:underline"
                    >
                      {p.name}
                    </a>
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded px-2 py-0.5 text-xs ${PLAYER_STATUS[p.status].className}`}>
                    {PLAYER_STATUS[p.status].label}
                  </span>
                </td>
                <td className="px-4 py-3 text-white tabular-nums">
                  {p.passed}/{p.total}
                </td>
                <td className={`px-4 py-3 ${VERDICTS[p.bestVerdict]?.color ?? 'text-slate-500'}`}>
                  {VERDICTS[p.bestVerdict]?.label ?? '—'}
                </td>
                <td className="px-4 py-3 text-slate-300 tabular-nums">{formatDuration(p.timeTakenMs)}</td>
                <td className="px-4 py-3 text-slate-300 tabular-nums">
                  {p.attempts}/{battle.maxAttempts}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => kick(p)}
                    disabled={battle.status !== 'live'}
                    className="rounded-md border border-red-500/50 text-red-300 hover:bg-red-500/15 disabled:opacity-40 px-3 py-1"
                  >
                    Kick
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {players.length === 0 && <p className="p-6 text-slate-400 text-sm">No players left in this battle.</p>}
      </div>
    </div>
  )
}
