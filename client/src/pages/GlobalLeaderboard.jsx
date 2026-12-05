import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import api, { parseApiError } from '../api/client.js'
import Avatar from '../components/common/Avatar.jsx'
import { Trophy } from 'lucide-react'
import Alert from '../components/hud/Alert.jsx'
import EmptyState from '../components/hud/EmptyState.jsx'
import GlassPanel from '../components/hud/GlassPanel.jsx'
import PageHeader from '../components/hud/PageHeader.jsx'
import RankMedal from '../components/hud/RankMedal.jsx'
import { SkeletonRows } from '../components/hud/Skeleton.jsx'

// Gold, silver and bronze rows for the top 3 (the medal itself: hud/RankMedal)
const PODIUM_ROWS = {
  1: 'bg-amber-400/[0.07]',
  2: 'bg-slate-300/[0.05]',
  3: 'bg-orange-500/[0.06]',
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
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <PageHeader
        icon={Trophy}
        title="Leaderboard"
        subtitle="Players ranked by rating. Click a name to open their profile."
        className=""
        actions={
          unratedCount > 0 && (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-hud-cyan/20 px-3 py-2 text-sm text-slate-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-hud-cyan/70">
              <input
                type="checkbox"
                checked={showUnrated}
                onChange={(e) => setShowUnrated(e.target.checked)}
                className="h-4 w-4 accent-cyan-400"
              />
              Show unrated players ({unratedCount})
            </label>
          )
        }
      />

      {error && <Alert tone="danger">{error}</Alert>}
      {!players && !error && (
        <GlassPanel className="p-6" role="status">
          <span className="sr-only">Loading...</span>
          <SkeletonRows rows={8} />
        </GlassPanel>
      )}

      {shown && (
        <GlassPanel className="overflow-x-auto">
          <table className="hud-table">
            <thead>
              <tr>
                <th className="!pl-6">Rank</th>
                <th>Player</th>
                <th className="!text-right">Rating</th>
                <th className="!text-right">Battles</th>
                <th className="!pr-6 !text-right">Win rate</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const podiumRow = p.rank === null ? '' : (PODIUM_ROWS[p.rank] ?? '')
                const isMe = p.id === user.id
                return (
                  <tr
                    key={p.id}
                    className={`${podiumRow} ${isMe ? '!bg-hud-cyan/10 shadow-[inset_3px_0_0_var(--color-hud-cyan),inset_0_0_0_1px_rgb(34_211_238/0.35)]' : ''}`}
                  >
                    <td className="!pl-6">
                      {p.rank === null ? (
                        <span className="text-xs uppercase tracking-wide text-slate-400">Unrated</span>
                      ) : (
                        <RankMedal rank={p.rank} size="sm" />
                      )}
                    </td>
                    <td>
                      <Link to={`/profile/${p.id}`} className="flex items-center gap-3 text-white hover:text-hud-cyan-soft">
                        <Avatar user={p} size="sm" />
                        <span className="truncate">{p.name}</span>
                        {isMe && <span className="text-slate-400">(you)</span>}
                      </Link>
                    </td>
                    <td className="text-right font-display font-semibold text-hud-cyan-soft tabular-nums">{p.rating}</td>
                    <td className="text-right text-slate-300 tabular-nums">{p.battlesPlayed}</td>
                    <td className="!pr-6 text-right text-slate-300 tabular-nums">{p.battlesPlayed ? `${p.winRate}%` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {shown.length === 0 && (
            <EmptyState icon={Trophy} title={players.length === 0 ? 'No players yet.' : 'Nobody has played a battle yet.'} className="py-10" />
          )}
        </GlassPanel>
      )}
    </div>
  )
}
