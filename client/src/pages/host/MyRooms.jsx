import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, ChevronLeft, ChevronRight, DoorOpen, Plus, Radio } from 'lucide-react'
import api, { parseApiError } from '../../api/client.js'
import Alert from '../../components/hud/Alert.jsx'
import { DifficultyBadge, Pill } from '../../components/hud/Badges.jsx'
import EmptyState from '../../components/hud/EmptyState.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import PageHeader from '../../components/hud/PageHeader.jsx'
import { SkeletonRows } from '../../components/hud/Skeleton.jsx'

const STATUS_BADGES = {
  live: { label: 'Live', tone: 'green' },
  finishing: { label: 'Finishing', tone: 'amber' },
  ended: { label: 'Ended', tone: 'muted' },
}

function Winner({ battle }) {
  if (battle.status !== 'ended') return <span className="text-slate-500">In progress</span>
  if (battle.winners.length === 0) return <span className="text-slate-500">No winner (nobody passed a test)</span>
  return (
    <span>
      {battle.winners.map((w, i) => (
        <span key={w.id}>
          {i > 0 && ', '}
          <Link to={`/profile/${w.id}`} className="font-medium text-amber-200 hover:text-hud-cyan-soft hover:underline">
            {w.name}
          </Link>
        </span>
      ))}
      {battle.winners.length > 1 && <span className="text-slate-400"> (shared #1)</span>}
    </span>
  )
}

// /my-rooms (hosts, M11): every battle this host ran, newest first, 10 per page
export default function MyRooms() {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null) // { battles, page, pages, total }
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get('/battles/hosted', { params: { page } })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [page])

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-10">
      <PageHeader
        icon={DoorOpen}
        eyebrow="Host console"
        title="My Rooms"
        className=""
        subtitle={<>Every battle you have hosted{data ? ` (${data.total})` : ''}. Open one to see its full results or download them.</>}
        actions={
          <>
            <GlowButton to="/analytics" variant="secondary" size="sm" icon={BarChart3}>
              Class analytics
            </GlowButton>
            <GlowButton to="/rooms/new" size="sm" icon={Plus}>
              Create Room
            </GlowButton>
          </>
        }
      />

      {error && <Alert tone="danger">{error}</Alert>}
      {!data && !error && (
        <GlassPanel className="rounded-xl p-6" role="status">
          <span className="sr-only">Loading your battles...</span>
          <SkeletonRows rows={6} />
        </GlassPanel>
      )}

      {data && data.total === 0 && (
        <GlassPanel className="rounded-xl p-8">
          <EmptyState
            icon={DoorOpen}
            title="You have not hosted a battle yet."
            text="Create a room, share the code, and start a battle: it will appear here."
          />
        </GlassPanel>
      )}

      {data && data.total > 0 && (
        <GlassPanel className="overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="hud-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Room</th>
                  <th>Problem</th>
                  <th>Players</th>
                  <th>Winner</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.battles.map((b) => {
                  const running = b.status !== 'ended'
                  const status = STATUS_BADGES[b.status]
                  return (
                    <tr key={b.code}>
                      <td className="whitespace-nowrap text-slate-300">
                        {new Date(b.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                      </td>
                      <td className="font-mono tracking-widest text-hud-cyan-soft">{b.code}</td>
                      <td className="min-w-48">
                        <p className="font-medium text-white">{b.problem.title}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                          <DifficultyBadge difficulty={b.problem.difficulty} /> {b.problem.topic}
                        </p>
                      </td>
                      <td className="whitespace-nowrap tabular-nums text-slate-300">
                        <span className="font-display text-white">{b.players}</span>
                        <span className="text-xs text-slate-500"> ({b.solved} solved)</span>
                      </td>
                      <td className="min-w-40">
                        <Winner battle={b} />
                      </td>
                      <td>
                        <Pill tone={status.tone}>
                          {b.status === 'live' && <Radio className="h-3 w-3 animate-pulse motion-reduce:animate-none" aria-hidden="true" />}
                          {status.label}
                        </Pill>
                      </td>
                      <td className="text-right">
                        <GlowButton to={`/rooms/${b.code}/${running ? 'host' : 'results'}`} variant={running ? 'primary' : 'secondary'} size="xs">
                          {running ? 'Open host view' : 'Results'}
                        </GlowButton>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {data.pages > 1 && (
            <div className="flex items-center justify-between gap-2 border-t border-hud-cyan/10 px-4 py-3 text-sm">
              <GlowButton variant="ghost" size="sm" icon={ChevronLeft} onClick={() => setPage((p) => p - 1)} disabled={page <= 1}>
                Newer
              </GlowButton>
              <span className="text-slate-400">
                Page <span className="font-display text-white">{data.page}</span> of {data.pages}
              </span>
              <GlowButton variant="ghost" size="sm" iconRight={ChevronRight} onClick={() => setPage((p) => p + 1)} disabled={page >= data.pages}>
                Older
              </GlowButton>
            </div>
          )}
        </GlassPanel>
      )}
    </div>
  )
}
