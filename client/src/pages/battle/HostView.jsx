import { lazy, Suspense, useCallback, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import useBattle from '../../hooks/useBattle.js'
import api, { parseApiError } from '../../api/client.js'
import { PLAYER_STATUS } from '../../constants/battle.js'
import { formatDuration } from '../../utils/format.js'
import CountdownTimer from '../../components/battle/CountdownTimer.jsx'
import ExportButtons from '../../components/battle/ExportButtons.jsx'
import KickedPlayers from '../../components/rooms/KickedPlayers.jsx'
import SuspiciousBadge from '../../components/battle/SuspiciousBadge.jsx'
import IntegrityPanel from '../../components/battle/IntegrityPanel.jsx'
import useAntiCheatReport from '../../hooks/useAntiCheatReport.js'
import { homePath, isAdmin } from '../../utils/roles.js'
import { Eye, MonitorPlay, Square, UserX, Users } from 'lucide-react'
import Alert from '../../components/hud/Alert.jsx'
import AnimatedNumber from '../../components/hud/AnimatedNumber.jsx'
import { VerdictBadge } from '../../components/hud/Badges.jsx'
import EmptyState from '../../components/hud/EmptyState.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import { PageSkeleton } from '../../components/hud/Skeleton.jsx'

// The live code viewer brings in the Monaco editor: loaded only when the host first opens it
const SpectatePanel = lazy(() => import('../../components/battle/SpectatePanel.jsx'))

// What the host sees during the battle: every player's live status and score, with kick and end buttons.
// M11: click a player to watch their code live; export the standings; let removed players back in.
// M12: admins open the same page read-only (no End Battle, Kick or Allow back), to investigate reports.
export default function HostView() {
  const { code: rawCode } = useParams()
  const roomCode = rawCode.toUpperCase()
  const { user } = useAuth()
  const { battle, clockOffset, error, notice } = useBattle(roomCode)
  const [actionError, setActionError] = useState('')
  const [ending, setEnding] = useState(false)
  const [expired, setExpired] = useState(false) // the timer reached zero
  const handleExpire = useCallback(() => setExpired(true), [])
  const [watchingId, setWatchingId] = useState(null) // the player whose code is open
  const [kickedVersion, setKickedVersion] = useState(0) // reloads the removed players list
  const closeSpectate = useCallback(() => setWatchingId(null), [])
  // M12: suspicious activity per player, updated live
  const isHost = Boolean(battle && battle.hostId === user.id)
  const readOnly = isAdmin(user) && !isHost
  const integrity = useAntiCheatReport(roomCode, { enabled: isHost || readOnly, live: true })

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
    return <PageSkeleton label="Loading battle" />
  }
  // Players have the arena instead
  if (!isHost && !readOnly) {
    return <Navigate to={`/rooms/${roomCode}/battle`} replace />
  }

  const live = battle.status === 'live' && !expired
  const players = battle.leaderboard
  const count = (status) => players.filter((p) => p.status === status).length
  // Gone from the leaderboard (kicked): the panel closes
  const watching = players.find((p) => p.userId === watchingId) ?? null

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
      setKickedVersion((n) => n + 1)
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

  const tiles = [
    ['Players', players.length, 'text-white'],
    ['Accepted', count('accepted'), 'text-emerald-300'],
    ['Submitted', count('submitted'), 'text-amber-300'],
    ['Out of attempts', count('out_of_attempts'), 'text-orange-300'],
    ['Still coding', count('coding'), 'text-hud-cyan-soft'],
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {banner && <Alert tone="warning">{banner}</Alert>}

      <GlassPanel glow className="flex flex-wrap items-center justify-between gap-6 p-6">
        <div className="min-w-0">
          <p className="hud-label flex items-center gap-1.5 !text-hud-cyan-soft">
            <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
            {readOnly ? 'Admin view (read-only)' : 'Host view'} · Room {battle.code}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-wide text-white">{battle.problem.title}</h1>
          {/* Same counts as before, also as tiles below */}
          <p className="sr-only">
            {players.length} players · {count('accepted')} accepted · {count('submitted')} submitted · {count('out_of_attempts')} out of attempts ·{' '}
            {count('coding')} still coding
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <ExportButtons roomCode={roomCode} onError={setActionError} />
          <CountdownTimer endsAt={battle.endsAt} clockOffset={clockOffset} onExpire={handleExpire} />
          {!readOnly && (
            <GlowButton variant="danger" icon={Square} onClick={endBattle} disabled={!live || ending}>
              {ending ? 'Ending...' : 'End Battle'}
            </GlowButton>
          )}
        </div>
      </GlassPanel>

      <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map(([label, value, color]) => (
          <GlassPanel key={label} brackets={false} className="px-4 py-3">
            <p className="hud-label">{label}</p>
            <AnimatedNumber value={value} duration={0.6} className={`mt-1 block font-display text-2xl font-bold ${color}`} />
          </GlassPanel>
        ))}
      </div>

      {/* Live monitor: one card per player. Click a card to watch the code. */}
      {players.length === 0 ? (
        <GlassPanel>
          <EmptyState icon={Users} title="No players left in this battle." />
        </GlassPanel>
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {players.map((p) => {
              const status = PLAYER_STATUS[p.status]
              const pct = p.total > 0 ? (p.passed / p.total) * 100 : 0
              return (
                <li
                  key={p.userId}
                  onClick={() => setWatchingId(p.userId)}
                  title="Click to watch this player's code live"
                  className={`hud-glass relative cursor-pointer rounded-xl p-4 transition-all ${
                    p.userId === watchingId ? '!border-hud-cyan shadow-glow' : 'hover:border-hud-cyan/40 hover:shadow-glow-sm'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-display text-lg font-bold text-hud-cyan-soft">#{p.rank}</span>
                    <span
                      title={p.online ? 'In the battle' : 'Not connected'}
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${p.online ? 'bg-hud-green shadow-[0_0_6px_rgb(52_211_153)]' : 'bg-slate-600'}`}
                    />
                    {/* A new tab, so the host view stays open during the battle */}
                    <a
                      href={`/profile/${p.userId}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Open profile in a new tab"
                      onClick={(e) => e.stopPropagation()}
                      className="min-w-0 truncate font-medium text-white hover:text-hud-cyan-soft hover:underline"
                    >
                      {p.name}
                    </a>
                    <span className="ml-auto" title="Tab switches, leaving the window and pastes from outside the editor">
                      <span className="sr-only">Suspicious: </span>
                      <SuspiciousBadge counts={integrity.report?.counts[p.userId]} />
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className={`rounded px-2 py-0.5 text-xs ${status.className}`}>{status.label}</span>
                    {p.bestVerdict ? <VerdictBadge verdict={p.bestVerdict} /> : <span className="text-xs text-slate-500">—</span>}
                  </div>

                  <div className="mt-3">
                    <div className="flex items-baseline justify-between text-xs text-slate-400">
                      <span>Tests passed</span>
                      <span className="font-display text-sm text-white tabular-nums">
                        {p.passed}/{p.total}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-hud-cyan/10" aria-hidden="true">
                      <div className={`h-full rounded-full transition-[width] duration-500 ${pct === 100 ? 'bg-hud-green' : 'bg-hud-cyan'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="text-slate-400">Time</dt>
                      <dd className="font-mono text-slate-200 tabular-nums">{formatDuration(p.timeTakenMs)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Attempts</dt>
                      <dd className="font-mono text-slate-200 tabular-nums">
                        {p.attempts}/{battle.maxAttempts}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 flex gap-2">
                    <GlowButton
                      variant="secondary"
                      size="xs"
                      icon={Eye}
                      onClick={(e) => {
                        e.stopPropagation()
                        setWatchingId(p.userId)
                      }}
                    >
                      Watch code
                    </GlowButton>
                    {!readOnly && (
                      <GlowButton
                        variant="danger"
                        size="xs"
                        icon={UserX}
                        onClick={(e) => {
                          e.stopPropagation()
                          kick(p)
                        }}
                        disabled={battle.status !== 'live'}
                      >
                        Kick
                      </GlowButton>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <p className="text-xs text-slate-400">Click a player to watch their code live (read-only; it updates a moment after they stop typing).</p>
        </>
      )}

      {!readOnly && (
        <KickedPlayers roomCode={roomCode} live={battle.status === 'live'} refreshKey={kickedVersion} onError={setActionError} />
      )}

      <IntegrityPanel report={integrity.report} error={integrity.error} startedAt={battle.startedAt} ended={false} />

      {watching && (
        <Suspense
          fallback={
            <div className="fixed inset-y-0 right-0 z-40 w-full max-w-3xl border-l border-hud-cyan/25 bg-hud-950/95 p-6 text-slate-400 backdrop-blur-xl">
              Loading code viewer...
            </div>
          }
        >
          <SpectatePanel roomCode={roomCode} player={watching} onClose={closeSpectate} />
        </Suspense>
      )}
    </div>
  )
}
