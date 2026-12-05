import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { DIFFICULTY_STYLES } from '../../constants/rooms.js'

const STATUS_BADGES = {
  live: { label: 'Live', className: 'bg-green-500/15 text-green-300' },
  finishing: { label: 'Finishing', className: 'bg-yellow-500/15 text-yellow-300' },
  ended: { label: 'Ended', className: 'bg-slate-700 text-slate-300' },
}

function Winner({ battle }) {
  if (battle.status !== 'ended') return <span className="text-slate-500">In progress</span>
  if (battle.winners.length === 0) return <span className="text-slate-500">No winner (nobody passed a test)</span>
  return (
    <span>
      {battle.winners.map((w, i) => (
        <span key={w.id}>
          {i > 0 && ', '}
          <Link to={`/profile/${w.id}`} className="text-white hover:text-indigo-300 hover:underline">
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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">My Rooms</h1>
          <p className="text-sm text-slate-400">
            Every battle you have hosted{data ? ` (${data.total})` : ''}. Open one to see its full results or download them.
          </p>
        </div>
        <div className="flex gap-3">
          <Link to="/analytics" className="rounded-md border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700">
            Class analytics
          </Link>
          <Link to="/rooms/new" className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
            Create Room
          </Link>
        </div>
      </div>

      {error && <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-red-300">{error}</p>}
      {!data && !error && <p className="text-slate-400">Loading your battles...</p>}

      {data && data.total === 0 && (
        <div className="rounded-xl bg-slate-800 p-8 text-center shadow-lg">
          <p className="text-slate-300">You have not hosted a battle yet.</p>
          <p className="mt-1 text-sm text-slate-400">Create a room, share the code, and start a battle: it will appear here.</p>
        </div>
      )}

      {data && data.total > 0 && (
        <div className="overflow-x-auto rounded-xl bg-slate-800 shadow-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3">Problem</th>
                <th className="px-4 py-3">Players</th>
                <th className="px-4 py-3">Winner</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {data.battles.map((b) => {
                const running = b.status !== 'ended'
                return (
                  <tr key={b.code}>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                      {new Date(b.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300">{b.code}</td>
                    <td className="px-4 py-3">
                      <p className="text-white">{b.problem.title}</p>
                      <p className="text-xs text-slate-400">
                        <span className={`capitalize ${DIFFICULTY_STYLES[b.problem.difficulty]}`}>{b.problem.difficulty}</span> · {b.problem.topic}
                      </p>
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-300">
                      {b.players}
                      <span className="text-xs text-slate-500"> ({b.solved} solved)</span>
                    </td>
                    <td className="px-4 py-3">
                      <Winner battle={b} />
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded px-2 py-0.5 text-xs ${STATUS_BADGES[b.status].className}`}>{STATUS_BADGES[b.status].label}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/rooms/${b.code}/${running ? 'host' : 'results'}`}
                        className="whitespace-nowrap rounded-md border border-slate-600 px-3 py-1 text-slate-200 hover:bg-slate-700"
                      >
                        {running ? 'Open host view' : 'Results'}
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {data.pages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-700 px-4 py-3 text-sm">
              <button
                onClick={() => setPage((p) => p - 1)}
                disabled={page <= 1}
                className="rounded-md border border-slate-600 px-3 py-1 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                ← Newer
              </button>
              <span className="text-slate-400">
                Page {data.page} of {data.pages}
              </span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= data.pages}
                className="rounded-md border border-slate-600 px-3 py-1 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                Older →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
