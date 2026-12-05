import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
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
import { ArrowLeft, Clock, Flag, Trophy, Users } from 'lucide-react'
import Alert from '../../components/hud/Alert.jsx'
import { VerdictBadge } from '../../components/hud/Badges.jsx'
import EmptyState from '../../components/hud/EmptyState.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import RankMedal from '../../components/hud/RankMedal.jsx'
import { PageSkeleton } from '../../components/hud/Skeleton.jsx'

const END_REASONS = {
  time_up: 'time ran out',
  host_ended: 'ended early by the host',
  all_finished: 'every player finished',
}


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
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Alert tone="danger" className="text-left">
          {error}
        </Alert>
        <Link to={homePath(user)} className="mt-6 inline-block text-hud-cyan-soft hover:underline">
          {isAdmin(user) ? 'Back to the admin panel' : 'Back to dashboard'}
        </Link>
      </div>
    )
  }
  if (!battle) {
    return <PageSkeleton label="Loading results" />
  }
  if (battle.status !== 'ended') {
    // The host and admins (read-only, M12) watch from the host view
    const isHost = battle.hostId === user.id || user.role === 'admin'
    return (
      <div className="mx-auto max-w-md px-4 py-20">
        <GlassPanel>
          <EmptyState
            icon={Clock}
            title="Battle still running"
            text="This battle is still running, so there are no results yet."
            action={
              <Link to={`/rooms/${roomCode}/${isHost ? 'host' : 'battle'}`} className="text-hud-cyan-soft hover:underline">
                Back to the battle
              </Link>
            }
          />
        </GlassPanel>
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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {exportError && <Alert tone="danger">{exportError}</Alert>}

      <GlassPanel glow className="flex flex-wrap items-center justify-between gap-6 p-6">
        <div className="min-w-0">
          <p className="hud-label flex items-center gap-1.5 !text-hud-cyan-soft">
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            Results · Room {battle.code}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-wide text-white">{battle.problem.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              {battle.leaderboard.length} players
            </span>
            <span>· {END_REASONS[battle.endReason] ?? 'time ran out'}</span>
            <span className="inline-flex items-center gap-1">
              · <Clock className="h-3.5 w-3.5" aria-hidden="true" /> lasted{' '}
              <span className="font-mono text-slate-200">{formatDuration(new Date(battle.endsAt) - new Date(battle.startedAt))}</span>
            </span>
          </p>
        </div>

        {me && (
          <div className="flex flex-wrap gap-4">
            <div className="flex items-center gap-3 rounded-lg border border-hud-cyan/15 bg-hud-950/60 px-5 py-3">
              <RankMedal rank={me.rank} size="lg" />
              <div>
                <p className="hud-label">Your rank</p>
                <p className="font-display text-2xl font-bold text-white">
                  #{me.rank}
                  <span className="font-sans text-sm font-normal text-slate-400"> of {battle.leaderboard.length}</span>
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-hud-cyan/15 bg-hud-950/60 px-5 py-3">
              <p className="hud-label">Rating</p>
              <p className="font-display text-2xl font-bold text-hud-cyan-soft">
                {me.ratingAfter} <span className={`text-base ${ratingChangeColor(me.ratingChange)}`}>{formatRatingChange(me.ratingChange)}</span>
              </p>
            </div>
          </div>
        )}
        {canExport && <ExportButtons roomCode={roomCode} onError={setExportError} />}
      </GlassPanel>

      <GlassPanel className="overflow-x-auto">
        <table className="hud-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Tests passed</th>
              <th>Time taken</th>
              <th>Best verdict</th>
              <th>Attempts</th>
              <th>Rating</th>
              {canReview && <th title="Tab switches, leaving the window and pastes from outside the editor">Suspicious</th>}
              <th>AI Review</th>
            </tr>
          </thead>
          <tbody>
            {battle.leaderboard.map((p) => (
              <tr key={p.userId} className={p.userId === user.id ? '!bg-hud-cyan/[0.08] shadow-[inset_3px_0_0_var(--color-hud-cyan)]' : ''}>
                <td>
                  <RankMedal rank={p.rank} size="sm" />
                </td>
                <td className="text-white">
                  <Link to={`/profile/${p.userId}`} className="hover:text-hud-cyan-soft hover:underline">
                    {p.name}
                  </Link>
                  {p.userId === user.id && <span className="text-slate-400"> (you)</span>}
                </td>
                <td className="font-display text-white tabular-nums">
                  {p.passed}/{p.total}
                </td>
                <td className="font-mono text-slate-300 tabular-nums">{formatDuration(p.timeTakenMs)}</td>
                <td>
                  {p.bestVerdict ? <VerdictBadge verdict={p.bestVerdict} /> : <span className="text-slate-400">No submission</span>}
                  {/* The battle ended before the judge answered for their final code (no attempt was used) */}
                  {p.notJudged && (
                    <span className="mt-1 block text-xs text-amber-300" title="Their last code could not be judged before the battle closed. No attempt was used for it.">
                      Not judged (judge unavailable)
                    </span>
                  )}
                </td>
                <td className="font-mono text-slate-300 tabular-nums">
                  {p.attempts}/{battle.maxAttempts}
                </td>
                <td className="whitespace-nowrap tabular-nums">
                  <span className="font-display text-slate-200">{p.ratingAfter}</span>{' '}
                  <span className={`font-semibold ${ratingChangeColor(p.ratingChange)}`}>({formatRatingChange(p.ratingChange)})</span>
                </td>
                {canReview && (
                  <td>
                    <SuspiciousBadge counts={integrity.report?.counts[p.userId]} />
                  </td>
                )}
                <td className="whitespace-nowrap">
                  {canSeeReview(p) ? (
                    <ReviewCell
                      state={aiReviews.loaded ? stateOf(p) : 'loading'}
                      onOpen={() => setOpenReviewId(p.userId)}
                      onRetry={p.userId === user.id ? retryReview : undefined}
                      retrying={retrying}
                    />
                  ) : (
                    <span className="text-slate-500">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {battle.leaderboard.length === 0 && <EmptyState icon={Trophy} title="No players finished this battle." className="py-10" />}
      </GlassPanel>

      <p className="text-xs text-slate-400">
        Each player's best submission counts. Ranking: most tests passed first; ties go to whoever reached that score first. Time taken is from the start of
        the battle to the best submission.
      </p>

      {reviewError && <Alert tone="danger">{reviewError}</Alert>}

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
        <IntegrityPanel report={integrity.report} error={integrity.error} startedAt={battle.startedAt} ended isAdmin={user.role === 'admin'} />
      )}

      <GlowButton to={homePath(user)} icon={ArrowLeft}>
        {isAdmin(user) ? 'Back to Admin Panel' : 'Back to Dashboard'}
      </GlowButton>
    </div>
  )
}
