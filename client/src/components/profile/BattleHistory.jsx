import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { formatRatingChange, ratingChangeColor } from '../../utils/format.js'
import BattleReviewModal from '../review/BattleReviewModal.jsx'

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' }

// The user's finished battles, newest first, 10 per page (loaded page by page from the server).
// Clicking a row opens that battle's Results page.
// canViewReviews (M9): a "View AI Review" button per battle (your own profile, or an admin).
export default function BattleHistory({ userId, canViewReviews = false, isMe = false }) {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null) // { battles, page, totalPages, total }
  const [error, setError] = useState('')
  const [reviewOf, setReviewOf] = useState(null) // the history row whose AI review is open

  useEffect(() => {
    let cancelled = false
    api
      .get(`/users/${userId}/battles`, { params: { page } })
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [userId, page])

  const open = (battle) => navigate(`/rooms/${battle.code}/results`)

  return (
    <section className="rounded-xl bg-slate-800 shadow-lg">
      <h2 className="px-6 pt-6 pb-4 text-lg font-semibold text-white">
        Battle history {data && <span className="text-sm font-normal text-slate-400">({data.total})</span>}
      </h2>

      {error && <p className="px-6 pb-6 text-sm text-red-300">{error}</p>}
      {!data && !error && <p className="px-6 pb-6 text-sm text-slate-400">Loading...</p>}
      {data?.total === 0 && <p className="px-6 pb-6 text-sm text-slate-400">No finished battles yet.</p>}

      {data?.total > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-6 py-3">Problem</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Rank</th>
                  <th className="px-4 py-3">Tests passed</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3">Rating</th>
                  {canViewReviews && <th className="px-4 py-3">AI Review</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {data.battles.map((b) => (
                  <tr
                    key={b.code}
                    onClick={() => open(b)}
                    onKeyDown={(e) => e.key === 'Enter' && open(b)}
                    tabIndex={0}
                    role="link"
                    title="Open the results of this battle"
                    className="cursor-pointer hover:bg-slate-700/40 focus:bg-slate-700/40 focus:outline-none"
                  >
                    <td className="px-6 py-3 text-white">{b.problemTitle}</td>
                    <td className="px-4 py-3 text-slate-300">{new Date(b.endedAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-white tabular-nums">
                      {MEDALS[b.rank] ?? ''} #{b.rank}
                      <span className="text-slate-500"> / {b.players}</span>
                    </td>
                    <td className="px-4 py-3 text-white tabular-nums">
                      {b.passed}/{b.total}
                    </td>
                    <td className="px-4 py-3 text-slate-300 tabular-nums">
                      {b.attempts}/{b.maxAttempts}
                    </td>
                    <td className={`px-4 py-3 font-medium tabular-nums ${ratingChangeColor(b.ratingChange)}`}>
                      {formatRatingChange(b.ratingChange)}
                    </td>
                    {canViewReviews && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        {b.bestVerdict ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setReviewOf(b)
                            }}
                            onKeyDown={(e) => e.stopPropagation()}
                            className="rounded-md border border-indigo-500/50 px-3 py-1 text-indigo-300 hover:bg-indigo-500/15"
                          >
                            ✨ View AI Review
                          </button>
                        ) : (
                          <span className="text-slate-500">No submission</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between px-6 py-4 text-sm">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={data.page <= 1}
              className="rounded-md border border-slate-600 px-3 py-1 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              ← Newer
            </button>
            <span className="text-slate-400">
              Page {data.page} of {data.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={data.page >= data.totalPages}
              className="rounded-md border border-slate-600 px-3 py-1 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              Older →
            </button>
          </div>
        </>
      )}
      {reviewOf && (
        <BattleReviewModal
          code={reviewOf.code}
          userId={userId}
          title={reviewOf.problemTitle}
          endedAt={reviewOf.endedAt}
          canRetry={isMe}
          onClose={() => setReviewOf(null)}
        />
      )}
    </section>
  )
}
