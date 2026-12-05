import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { formatRatingChange, ratingChangeColor } from '../../utils/format.js'
import BattleReviewModal from '../review/BattleReviewModal.jsx'
import { ChevronLeft, ChevronRight, History, Sparkles } from 'lucide-react'
import Alert from '../hud/Alert.jsx'
import EmptyState from '../hud/EmptyState.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import RankMedal from '../hud/RankMedal.jsx'
import { SkeletonRows } from '../hud/Skeleton.jsx'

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
    <GlassPanel as="section">
      <h2 className="flex items-center gap-2 px-6 pb-4 pt-6 font-display text-lg font-semibold tracking-wide text-white">
        <History className="h-5 w-5 text-hud-cyan" aria-hidden="true" />
        Battle history {data && <span className="font-sans text-sm font-normal text-slate-400">({data.total})</span>}
      </h2>

      {error && (
        <div className="px-6 pb-6">
          <Alert tone="danger">{error}</Alert>
        </div>
      )}
      {!data && !error && (
        <div className="px-6 pb-6" role="status">
          <span className="sr-only">Loading...</span>
          <SkeletonRows rows={4} />
        </div>
      )}
      {data?.total === 0 && <EmptyState icon={History} title="No finished battles yet." className="pb-10 pt-4" />}

      {data?.total > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="hud-table">
              <thead>
                <tr>
                  <th className="!pl-6">Problem</th>
                  <th>Date</th>
                  <th>Rank</th>
                  <th>Tests passed</th>
                  <th>Attempts</th>
                  <th>Rating</th>
                  {canViewReviews && <th>AI Review</th>}
                </tr>
              </thead>
              <tbody>
                {data.battles.map((b) => (
                  <tr
                    key={b.code}
                    onClick={() => open(b)}
                    onKeyDown={(e) => e.key === 'Enter' && open(b)}
                    tabIndex={0}
                    role="link"
                    title="Open the results of this battle"
                    className="cursor-pointer focus:bg-hud-cyan/5"
                  >
                    <td className="!pl-6 text-white">{b.problemTitle}</td>
                    <td className="text-slate-300">{new Date(b.endedAt).toLocaleDateString()}</td>
                    <td className="whitespace-nowrap text-white tabular-nums">
                      <RankMedal rank={b.rank} size="sm" />
                      <span className="text-slate-400"> / {b.players}</span>
                    </td>
                    <td className="font-display text-white tabular-nums">
                      {b.passed}/{b.total}
                    </td>
                    <td className="font-mono text-slate-300 tabular-nums">
                      {b.attempts}/{b.maxAttempts}
                    </td>
                    <td className={`font-display font-semibold tabular-nums ${ratingChangeColor(b.ratingChange)}`}>
                      {formatRatingChange(b.ratingChange)}
                    </td>
                    {canViewReviews && (
                      <td className="whitespace-nowrap">
                        {b.bestVerdict ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setReviewOf(b)
                            }}
                            onKeyDown={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-hud-cyan/40 bg-hud-cyan/5 px-3 py-1 text-hud-cyan-soft transition-all hover:bg-hud-cyan/15 hover:shadow-glow-sm"
                          >
                            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                            View AI Review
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

          <div className="flex items-center justify-between border-t border-hud-cyan/10 px-6 py-4 text-sm">
            <button
              onClick={() => setPage((p) => p - 1)}
              disabled={data.page <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-hud-cyan/25 px-3 py-1 text-slate-200 hover:bg-hud-cyan/10 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Newer
            </button>
            <span className="text-slate-400">
              Page {data.page} of {data.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={data.page >= data.totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-hud-cyan/25 px-3 py-1 text-slate-200 hover:bg-hud-cyan/10 disabled:opacity-40"
            >
              Older
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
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
    </GlassPanel>
  )
}
