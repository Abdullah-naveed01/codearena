import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
import { getSocket } from '../../socket/socket.js'
import { LANGUAGE_LABELS, PROBLEM_SOURCE_LABELS } from '../../constants/rooms.js'
import ProblemPreviewModal from '../../components/battle/ProblemPreviewModal.jsx'
import KickedPlayers from '../../components/rooms/KickedPlayers.jsx'
import { Check, Copy, DoorClosed, LogOut, Play, Settings2, UserX, Users } from 'lucide-react'
import Avatar from '../../components/common/Avatar.jsx'
import Alert from '../../components/hud/Alert.jsx'
import { DifficultyBadge, Pill } from '../../components/hud/Badges.jsx'
import EmptyState from '../../components/hud/EmptyState.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import HudOrb from '../../components/hud/HudOrb.jsx'
import { PageSkeleton } from '../../components/hud/Skeleton.jsx'

export default function Lobby() {
  const { code: rawCode } = useParams()
  const code = rawCode.toUpperCase()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [room, setRoom] = useState(null)
  const [error, setError] = useState('')
  const [joined, setJoined] = useState(false) // true once we are the host or a player
  const [liveError, setLiveError] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  // Problem preview (host only, M4)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [preview, setPreview] = useState(null) // { problem, hiddenTestCount, origin, notice }
  // What the preview is waiting for: null, 'open' (the room's problem), 'ai' (Regenerate) or 'bank' (another saved one)
  const [loading, setLoading] = useState(null)
  const [starting, setStarting] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const isHost = room?.host.id === user.id
  const [kickedVersion, setKickedVersion] = useState(0) // reloads the removed players list (M11)

  // 1. Load the room. Opening a shared link to a room you are not in joins it automatically.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        let r = (await api.get(`/rooms/${code}`)).data.room
        const isPlayer = r.players.some((p) => p.id === user.id)
        const isRoomHost = r.host.id === user.id
        // A battle was played here: show its results
        if (r.status === 'ended' && r.startedAt && (isPlayer || isRoomHost)) {
          if (!cancelled) navigate(`/rooms/${code}/results`, { replace: true })
          return
        }
        if (r.status === 'ended') throw new Error('This room has been closed.')
        // The battle already started (e.g. this page was refreshed): the host goes to the host view,
        // players go straight back into the arena
        if (r.status === 'live' && (isPlayer || isRoomHost)) {
          if (!cancelled) navigate(`/rooms/${code}/${isRoomHost ? 'host' : 'battle'}`, { replace: true })
          return
        }
        if (r.host.id !== user.id && !isPlayer) r = (await api.post('/rooms/join', { code })).data.room
        if (!cancelled) {
          setRoom(r)
          setJoined(true)
        }
      } catch (err) {
        if (!cancelled) setError(err.response ? parseApiError(err).message : err.message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [code, user.id, navigate])

  // 2. Once we are in the room, listen for live updates over Socket.io
  useEffect(() => {
    if (!joined) return
    const socket = getSocket()
    const leaveToDashboard = (notice) => navigate('/dashboard', { replace: true, state: { notice } })

    const subscribe = () => {
      setLiveError('')
      socket.emit('lobby:subscribe', { code })
    }
    const onUpdate = ({ room: r }) => r.code === code && setRoom(r)
    const onKicked = (p) => p.code === code && leaveToDashboard(`You were removed from room ${code} by the host.`)
    const onClosed = (p) => p.code === code && leaveToDashboard(`Room ${code} was closed.`)
    // The host started the battle: the host opens the host view, players open the arena
    const onBattleStarted = (p) => {
      if (p.code === code) navigate(`/rooms/${code}/${isHost ? 'host' : 'battle'}`, { replace: true })
    }
    const onLobbyError = ({ message }) => setLiveError(message)
    const onConnectError = () => setLiveError('Live updates are not connected. Retrying...')

    socket.on('connect', subscribe) // also re-subscribes after a reconnect
    socket.on('connect_error', onConnectError)
    socket.on('lobby:update', onUpdate)
    socket.on('lobby:kicked', onKicked)
    socket.on('lobby:closed', onClosed)
    socket.on('battle:started', onBattleStarted)
    socket.on('lobby:error', onLobbyError)
    if (socket.connected) subscribe()

    return () => {
      socket.emit('lobby:unsubscribe', { code })
      socket.off('connect', subscribe)
      socket.off('connect_error', onConnectError)
      socket.off('lobby:update', onUpdate)
      socket.off('lobby:kicked', onKicked)
      socket.off('lobby:closed', onClosed)
      socket.off('battle:started', onBattleStarted)
      socket.off('lobby:error', onLobbyError)
    }
  }, [joined, isHost, code, navigate])

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Alert tone="danger" className="text-left">
          {error}
        </Alert>
        <Link to="/dashboard" className="mt-6 inline-block text-hud-cyan-soft hover:underline">
          Back to dashboard
        </Link>
      </div>
    )
  }

  if (!room) {
    return <PageSkeleton label="Loading room" />
  }

  const { settings } = room

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setLiveError('Could not copy. Select the code and copy it manually.')
    }
  }

  const leaveRoom = async () => {
    if (isHost && !window.confirm('Close this room for everyone?')) return
    setBusy(true)
    try {
      await api.post(`/rooms/${room.code}/leave`)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setLiveError(parseApiError(err).message)
      setBusy(false)
    }
  }

  // M4: "Start Battle" first shows the host the room's problem. The server chose it when the room was
  // created (saved problem, or AI problem from the ready pool), so it is usually there at once.
  // kind: 'open' = the room's problem, 'ai' = Regenerate (new AI problem), 'bank' = another saved problem.
  // Only "Use this problem" actually starts the battle.
  const loadPreview = async (kind) => {
    setLoading(kind)
    setPreviewError('')
    try {
      const body = kind === 'open' ? {} : { regenerate: true, source: kind }
      const { data } = await api.post(`/rooms/${room.code}/problem/preview`, body)
      setPreview(data)
    } catch (err) {
      setPreviewError(parseApiError(err).message)
    } finally {
      setLoading(null)
    }
  }

  // Asks the server every time (it is fast): it swaps the problem if a player who joined since has
  // already seen it. Reopening after Cancel otherwise shows the same problem.
  const openPreview = () => {
    setPreviewOpen(true)
    if (!loading) loadPreview('open')
  }

  // The server marks the room live and broadcasts battle:started, which moves the players to the arena.
  // The host goes to the host view.
  const startBattle = async () => {
    setStarting(true)
    setPreviewError('')
    try {
      await api.post(`/rooms/${room.code}/start`, { problemId: preview.problem.id })
      navigate(`/rooms/${room.code}/host`, { replace: true })
    } catch (err) {
      setPreviewError(parseApiError(err).message)
      setStarting(false)
    }
  }

  const kick = async (player) => {
    if (!window.confirm(`Remove ${player.name} from the room?`)) return
    try {
      await api.post(`/rooms/${room.code}/kick`, { userId: player.id })
      setKickedVersion((n) => n + 1)
    } catch (err) {
      setLiveError(parseApiError(err).message)
    }
  }

  const settingRows = [
    ['Topic', settings.topic],
    ['Difficulty', <DifficultyBadge key="d" difficulty={settings.difficulty} />],
    ['Problem', PROBLEM_SOURCE_LABELS[settings.problemSource ?? 'bank']],
    ['Time limit', `${settings.timeLimit} min`],
    ['Max players', settings.maxPlayers],
    ['Submit attempts', settings.maxAttempts ?? 3],
    ['Languages', settings.languages.map((l) => LANGUAGE_LABELS[l]).join(', ')],
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      {isHost && previewOpen && (
        <ProblemPreviewModal
          preview={preview}
          loading={loading}
          aiRoom={settings.problemSource === 'ai'}
          starting={starting}
          error={previewError}
          onUse={startBattle}
          onRegenerate={() => loadPreview('ai')}
          onOtherSaved={() => loadPreview('bank')}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {liveError && <Alert tone="warning">{liveError}</Alert>}

      {/* Room code + actions */}
      <GlassPanel glow className="flex flex-wrap items-center justify-between gap-6 p-6 sm:p-8">
        <div className="min-w-0">
          <p className="hud-label !text-hud-cyan-soft">Room code</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span className="hud-title-glow font-display text-4xl font-bold tracking-[0.25em] text-white sm:text-5xl">{room.code}</span>
            <GlowButton variant="secondary" size="sm" icon={copied ? Check : Copy} onClick={copyCode}>
              {copied ? 'Copied!' : 'Copy'}
            </GlowButton>
          </div>
          <p className="mt-2 text-sm text-slate-400">
            Hosted by <span className="text-white">{room.host.name}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {isHost && room.status === 'waiting' && (
            <GlowButton
              variant="success"
              size="lg"
              icon={Play}
              onClick={openPreview}
              disabled={busy || room.players.length === 0}
              title={room.players.length === 0 ? 'Wait for at least one player to join' : undefined}
            >
              Start Battle
            </GlowButton>
          )}
          <GlowButton variant="danger" size="lg" icon={isHost ? DoorClosed : LogOut} onClick={leaveRoom} disabled={busy}>
            {isHost ? 'Close Room' : 'Leave Room'}
          </GlowButton>
        </div>
      </GlassPanel>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Settings */}
        <GlassPanel className="p-6">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-semibold tracking-wide text-white">
            <Settings2 className="h-4 w-4 text-hud-cyan" aria-hidden="true" />
            Settings
          </h2>
          <dl className="divide-y divide-hud-cyan/10 text-sm">
            {settingRows.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-slate-400">{label}</dt>
                <dd className="text-right text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </GlassPanel>

        {/* Players */}
        <GlassPanel className="p-6 lg:col-span-2">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-semibold tracking-wide text-white">
            <Users className="h-4 w-4 text-hud-cyan" aria-hidden="true" />
            Players{' '}
            <span className="font-sans text-sm font-normal text-slate-400">
              ({room.players.length}/{settings.maxPlayers})
            </span>
          </h2>

          {room.players.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No players yet"
              text={
                <>
                  Share the code <span className="font-mono text-white">{room.code}</span> to invite people.
                </>
              }
              className="py-8"
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {room.players.map((p) => (
                <li
                  key={p.id}
                  className={`flex items-center justify-between gap-3 rounded-lg border bg-hud-950/40 px-3 py-2.5 ${
                    p.id === user.id ? 'border-hud-cyan/40 shadow-glow-sm' : 'border-hud-cyan/10'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="relative">
                      <Avatar user={p} size="md" />
                      <span
                        title={p.online ? 'In the lobby' : 'Not connected'}
                        className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-hud-950"
                      >
                        {p.online && <span aria-hidden="true" className="absolute h-2.5 w-2.5 rounded-full bg-hud-green opacity-70 animate-hud-ping" />}
                        <span className={`relative h-2.5 w-2.5 rounded-full ${p.online ? 'bg-hud-green' : 'bg-slate-600'}`} />
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-white">
                        {p.name}
                        {p.id === user.id && <span className="text-slate-400"> (you)</span>}
                      </span>
                      <Pill tone="cyan" className="mt-0.5 font-display">
                        {p.rating}
                      </Pill>
                    </span>
                  </div>
                  {isHost && (
                    <GlowButton variant="danger" size="xs" icon={UserX} onClick={() => kick(p)}>
                      Kick
                    </GlowButton>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!isHost && (
            <div className="mt-6 flex items-center gap-4 rounded-lg border border-hud-cyan/15 bg-hud-950/40 p-4">
              <HudOrb className="h-14 w-14" />
              <p className="text-sm text-slate-300">
                Waiting for the host to start the battle
                <span aria-hidden="true" className="animate-pulse">
                  ...
                </span>
              </p>
            </div>
          )}
        </GlassPanel>
      </div>

      {isHost && <KickedPlayers roomCode={room.code} live={false} refreshKey={kickedVersion} onError={setLiveError} />}
    </div>
  )
}
