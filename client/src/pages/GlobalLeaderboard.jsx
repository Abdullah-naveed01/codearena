import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import api, { parseApiError } from '../api/client.js'
import Avatar from '../components/common/Avatar.jsx'

// Gold, silver and bronze for the top 3
const PODIUM = {
  1: { medal: '🥇', row: 'bg-amber-400/10', rank: 'text-amber-300' },
  2: { medal: '🥈', row: 'bg-slate-300/10', rank: 'text-slate-200' },
  3: { medal: '🥉', row: 'bg-orange-500/10', rank: 'text-orange-300' },
}

// /leaderboard: every player ranked by rating
export default function GlobalLeaderboard() {
  const { user } = useAuth()
  const [players, setPlayers] = useState(null)
  const [error, setError] = useState('')
  const [showUnrated, setShowUnrated] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get('/users/leaderboard')
      .then((res) => !cancelled && setPlayers(res.data.players))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [])

  // Players with no battles yet are "unrated": no rank, listed last, hidden unless asked for
  const unratedCount = players?.filter((p) => p.rank === null).length ?? 0
  const shown = players?.filter((p) => showUnrated || p.rank !== null)

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Leaderboard</h1>
          <p className="text-sm text-slate-400">Players ranked by rating. Click a name to open their profile.</p>
        </div>
        {unratedCount > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={showUnrated}
              onChange={(e) => setShowUnrated(e.target.checked)}
              className="h-4 w-4 accent-indigo-500"
            />
            Show unrated players ({unratedCount})
          </label>
        )}
      </div>

      {error && <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-red-300">{error}</p>}
      {!players && !error && <p className="text-slate-400">Loading...</p>}

      {shown && (
        <div className="overflow-x-auto rounded-xl bg-slate-800 shadow-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-6 py-3">Rank</th>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3 text-right">Rating</th>
                <th className="px-4 py-3 text-right">Battles</th>
                <th className="px-6 py-3 text-right">Win rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {shown.map((p) => {
                const podium = p.rank === null ? null : PODIUM[p.rank]
                const isMe = p.id === user.id
                return (
                  <tr
                    key={p.id}
                    className={`${podium?.row ?? ''} ${isMe ? 'outline outline-2 -outline-offset-2 outline-indigo-500 bg-indigo-500/15' : ''}`}
                  >
                    <td className={`px-6 py-3 font-semibold tabular-nums ${podium?.rank ?? 'text-slate-400'}`}>
                      {p.rank === null ? (
                        <span className="text-xs font-normal uppercase tracking-wide text-slate-500">Unrated</span>
                      ) : (
                        <>
                          {podium?.medal} #{p.rank}
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Link to={`/profile/${p.id}`} className="flex items-center gap-3 text-white hover:text-indigo-300">
                        <Avatar user={p} size="sm" />
                        <span className="truncate">{p.name}</span>
                        {isMe && <span className="text-slate-400">(you)</span>}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-indigo-300 tabular-nums">{p.rating}</td>
                    <td className="px-4 py-3 text-right text-slate-300 tabular-nums">{p.battlesPlayed}</td>
                    <td className="px-6 py-3 text-right text-slate-300 tabular-nums">
                      {p.battlesPlayed ? `${p.winRate}%` : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p className="p-6 text-sm text-slate-400">
              {players.length === 0 ? 'No players yet.' : 'Nobody has played a battle yet.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
