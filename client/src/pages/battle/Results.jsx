import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
import { VERDICTS } from '../../constants/verdicts.js'
import { formatDuration, formatRatingChange, ratingChangeColor } from '../../utils/format.js'
import ExportButtons from '../../components/battle/ExportButtons.jsx'
import SuspiciousBadge from '../../components/battle/SuspiciousBadge.jsx'
import IntegrityPanel from '../../components/battle/IntegrityPanel.jsx'
import useAntiCheatReport from '../../hooks/useAntiCheatReport.js'
import { homePath, isAdmin } from '../../utils/roles.js'
import useBattleReviews from '../../hooks/useBattleReviews.js'
import ReviewModal from '../../components/review/ReviewModal.jsx'
import ReviewCell from '../../components/review/ReviewCell.jsx'
import { reviewState } from '../../components/review/reviewState.js'

const END_REASONS = {
  time_up: 'time ran out',
  host_ended: 'ended early by the host',
  all_finished: 'every player finished',
}

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' }

// Final ranks, tests passed, time taken, best verdict and rating change for everyone
export default function Results() {
  const { code: rawCode } = useParams()
  const roomCode = rawCode.toUpperCase()
  const { user, refreshUser } = useAuth()
  const [battle, setBattle] = useState(null)
  const [error, setError] = useState('')
  const [exportError, setExportError] = useState('')
  // M12: suspicious activity and plagiarism, for the host and admins only (never other players)
  const canReview = Boolean(battle && battle.status === 'ended' && (battle.hostId === user.id || user.role === 'admin'))
  const integrity = useAntiCheatReport(roomCode, { enabled: canReview, waitForPlagiarism: true })
  // M9: AI code reviews, written in the background and shown here when ready (own review; host/admin: all)
  const ended = battle?.status === 'ended'
  const aiReviews = useBattleReviews(roomCode, { enabled: ended })
  const [openReviewId, setOpenReviewId] = useState(null) // the player whose review is open
  const [retrying, setRetrying] = useState(false)
  const [reviewError, setReviewError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get(`/rooms/${roomCode}/battle`)
      .then(({ data }) => !cancelled && setBattle(data.battle))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    refreshUser() // the rating has changed
    return () => {
      cancelled = true
    }
  }, [roomCode, refreshUser])

  if (error) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <p className="text-red-300 bg-red-500/15 border border-red-500/40 rounded-md px-4 py-3">{error}</p>
        <Link to={homePath(user)} className="inline-block mt-6 text-indigo-400 hover:underline">
          {isAdmin(user) ? 'Back to the admin panel' : 'Back to dashboard'}
        </Link>
      </div>
    )
  }
  if (!battle) {
    return <p className="text-center text-slate-400 mt-20">Loading results...</p>
  }
  if (battle.status !== 'ended') {
    // The host and admins (read-only, M12) watch from the host view
    const isHost = battle.hostId === user.id || user.role === 'admin'
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-slate-300">This battle is still running, so there are no results yet.</p>
        <Link
          to={`/rooms/${roomCode}/${isHost ? 'host' : 'battle'}`}
          className="inline-block text-indigo-400 hover:underline"
        >
          Back to the battle
        </Link>
      </div>
    )
  }

  const me = battle.leaderboard.find((p) => p.userId === user.id)
  // Your own review, or every review for the host / admins
  const canSeeReview = (p) => p.userId === user.id || aiReviews.canSeeAll
  const stateOf = (p) => reviewState(aiReviews.reviews[p.userId], { hasSubmission: p.bestVerdict !== null, endedAt: battle.endedAt })
  const openPlayer = battle.leaderboard.find((p) => p.userId === openReviewId)

  const retryReview = async () => {
    setRetrying(true)
    setReviewError('')
    try {
      await aiReviews.retry()
    } catch (err) {
      setReviewError(parseApiError(err).message)
    } finally {
      setRetrying(false)
    }
  }
  // The host (and admins) can download the results as CSV or Excel (M11)
  const canExport = battle.hostId === user.id || user.role === 'admin'

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-6">
      {exportError && (
        <p className="rounded-md bg-red-500/15 border border-red-500/40 px-4 py-3 text-red-300">{exportError}</p>
      )}
      <div className="bg-slate-800 rounded-xl p-6 shadow-lg flex flex-wrap items-center justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Results · Room {battle.code}</p>
          <h1 className="text-2xl font-bold text-white">{battle.problem.title}</h1>
          <p className="text-sm text-slate-400 mt-1">
            {battle.leaderboard.length} players ·{' '}
            {END_REASONS[battle.endReason] ?? 'time ran out'} · lasted{' '}
            {formatDuration(new Date(battle.endsAt) - new Date(battle.startedAt))}
          </p>
        </div>

        {me && (
          <div className="flex gap-4">
            <div className="rounded-lg bg-slate-900 px-5 py-3 text-center">
              <p className="text-xs uppercase tracking-wide text-slate-500">Your rank</p>
              <p className="text-2xl font-bold text-white">
                {MEDALS[me.rank] ?? ''} #{me.rank}
                <span className="text-sm font-normal text-slate-400"> of {battle.leaderboard.length}</span>
              </p>
            </div>
            <div className="rounded-lg bg-slate-900 px-5 py-3 text-center">
              <p className="text-xs uppercase tracking-wide text-slate-500">Rating</p>
              <p className="text-2xl font-bold text-indigo-400">
                {me.ratingAfter}{' '}
                <span className={`text-base ${ratingChangeColor(me.ratingChange)}`}>
                  {formatRatingChange(me.ratingChange)}
                </span>
              </p>
            </div>
          </div>
        )}
        {canExport && <ExportButtons roomCode={roomCode} onError={setExportError} />}
      </div>

      <div className="bg-slate-800 rounded-xl shadow-lg overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-slate-500 border-b border-slate-700">
              <th className="px-4 py-3">Rank</th>
              <th className="px-4 py-3">Player</th>
              <th className="px-4 py-3">Tests passed</th>
              <th className="px-4 py-3">Time taken</th>
              <th className="px-4 py-3">Best verdict</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3">Rating</th>
              {canReview && (
                <th className="px-4 py-3" title="Tab switches, leaving the window and pastes from outside the editor">
                  Suspicious
                </th>
              )}
              <th className="px-4 py-3">AI Review</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/60">
            {battle.leaderboard.map((p) => (
              <tr key={p.userId} className={p.userId === user.id ? 'bg-indigo-500/10' : ''}>
                <td className="px-4 py-3 font-semibold text-white">
                  {MEDALS[p.rank] ?? ''} #{p.rank}
                </td>
                <td className="px-4 py-3 text-white">
                  <Link to={`/profile/${p.userId}`} className="hover:text-indigo-300 hover:underline">
                    {p.name}
                  </Link>
                  {p.userId === user.id && <span className="text-slate-400"> (you)</span>}
                </td>
                <td className="px-4 py-3 text-white tabular-nums">
                  {p.passed}/{p.total}
                </td>
                <td className="px-4 py-3 text-slate-300 tabular-nums">{formatDuration(p.timeTakenMs)}</td>
                <td className={`px-4 py-3 ${VERDICTS[p.bestVerdict]?.color ?? 'text-slate-500'}`}>
                  {VERDICTS[p.bestVerdict]?.label ?? 'No submission'}
                  {/* The battle ended before the judge answered for their final code (no attempt was used) */}
                  {p.notJudged && (
                    <span className="block text-xs text-yellow-300" title="Their last code could not be judged before the battle closed. No attempt was used for it.">
                      Not judged (judge unavailable)
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-300 tabular-nums">
                  {p.attempts}/{battle.maxAttempts}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  <span className="text-slate-300">{p.ratingAfter}</span>{' '}
                  <span className={ratingChangeColor(p.ratingChange)}>({formatRatingChange(p.ratingChange)})</span>
                </td>
                {canReview && (
                  <td className="px-4 py-3">
                    <SuspiciousBadge counts={integrity.report?.counts[p.userId]} />
                  </td>
                )}
                <td className="px-4 py-3 whitespace-nowrap">
                  {canSeeReview(p) ? (
                    <ReviewCell
                      state={aiReviews.loaded ? stateOf(p) : 'loading'}
                      onOpen={() => setOpenReviewId(p.userId)}
                      onRetry={p.userId === user.id ? retryReview : undefined}
                      retrying={retrying}
                    />
                  ) : (
                    <span className="text-slate-600">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {battle.leaderboard.length === 0 && <p className="p-6 text-slate-400 text-sm">No players finished this battle.</p>}
      </div>

      <p className="text-xs text-slate-500">
        Each player's best submission counts. Ranking: most tests passed first; ties go to whoever reached that score first. Time taken is from the start of
        the battle to the best submission.
      </p>

      {reviewError && <p className="rounded-md bg-red-500/15 border border-red-500/40 px-4 py-3 text-red-300">{reviewError}</p>}

      {openPlayer && (
        <ReviewModal
          title={`${openPlayer.name}${openPlayer.userId === user.id ? ' (you)' : ''}`}
          subtitle={battle.problem.title}
          review={aiReviews.reviews[openPlayer.userId] ?? null}
          onRetry={openPlayer.userId === user.id ? retryReview : undefined}
          retrying={retrying}
          onClose={() => setOpenReviewId(null)}
        />
      )}

      {canReview && (
        <IntegrityPanel
          report={integrity.report}
          error={integrity.error}
          startedAt={battle.startedAt}
          ended
          isAdmin={user.role === 'admin'}
        />
      )}

      <Link to={homePath(user)} className="inline-block rounded-md bg-indigo-600 hover:bg-indigo-500 px-4 py-2 font-medium text-white">
        {isAdmin(user) ? 'Back to Admin Panel' : 'Back to Dashboard'}
      </Link>
    </div>
  )
}
