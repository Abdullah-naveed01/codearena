import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
import { getSocket } from '../../socket/socket.js'
import { DIFFICULTY_STYLES, LANGUAGE_LABELS, PROBLEM_SOURCE_LABELS } from '../../constants/rooms.js'
import ProblemPreviewModal from '../../components/battle/ProblemPreviewModal.jsx'
import KickedPlayers from '../../components/rooms/KickedPlayers.jsx'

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
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <p className="text-red-300 bg-red-500/15 border border-red-500/40 rounded-md px-4 py-3">{error}</p>
        <Link to="/dashboard" className="inline-block mt-6 text-indigo-400 hover:underline">
          Back to dashboard
        </Link>
      </div>
    )
  }

  if (!room) {
    return <p className="text-center text-slate-400 mt-20">Loading room...</p>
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

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-6">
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

      {liveError && (
        <div className="rounded-md bg-yellow-500/15 border border-yellow-500/40 px-4 py-3 text-yellow-200">
          {liveError}
        </div>
      )}

      {/* Room code + actions */}
      <div className="bg-slate-800 rounded-xl p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Room code</p>
          <div className="flex items-center gap-3">
            <span className="font-mono text-4xl font-bold tracking-[0.3em] text-white">{room.code}</span>
            <button
              onClick={copyCode}
              className="rounded-md border border-slate-600 hover:bg-slate-700 px-3 py-1 text-sm text-slate-300"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Hosted by <span className="text-white">{room.host.name}</span>
          </p>
        </div>

        <div className="flex gap-3">
          {isHost && room.status === 'waiting' && (
            <button
              onClick={openPreview}
              disabled={busy || room.players.length === 0}
              title={room.players.length === 0 ? 'Wait for at least one player to join' : undefined}
              className="rounded-md bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2 font-medium text-white"
            >
              Start Battle
            </button>
          )}
          <button
            onClick={leaveRoom}
            disabled={busy}
            className="rounded-md bg-red-600 hover:bg-red-500 disabled:opacity-60 px-5 py-2 font-medium text-white"
          >
            {isHost ? 'Close Room' : 'Leave Room'}
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Settings */}
        <div className="bg-slate-800 rounded-xl p-6 shadow-lg">
          <h2 className="text-lg font-semibold text-white mb-4">Settings</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-400">Topic</dt>
              <dd className="text-white text-right">{settings.topic}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Difficulty</dt>
              <dd className={`capitalize font-medium ${DIFFICULTY_STYLES[settings.difficulty]}`}>
                {settings.difficulty}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Problem</dt>
              <dd className="text-white">{PROBLEM_SOURCE_LABELS[settings.problemSource ?? 'bank']}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Time limit</dt>
              <dd className="text-white">{settings.timeLimit} min</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Max players</dt>
              <dd className="text-white">{settings.maxPlayers}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Submit attempts</dt>
              <dd className="text-white">{settings.maxAttempts ?? 3}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Languages</dt>
              <dd className="text-white text-right">
                {settings.languages.map((l) => LANGUAGE_LABELS[l]).join(', ')}
              </dd>
            </div>
          </dl>
        </div>

        {/* Players */}
        <div className="bg-slate-800 rounded-xl p-6 shadow-lg md:col-span-2">
          <h2 className="text-lg font-semibold text-white mb-4">
            Players{' '}
            <span className="text-slate-400 font-normal">
              ({room.players.length}/{settings.maxPlayers})
            </span>
          </h2>

          {room.players.length === 0 ? (
            <p className="text-slate-400 text-sm">
              No players yet. Share the code <span className="font-mono text-white">{room.code}</span> to invite
              people.
            </p>
          ) : (
            <ul className="divide-y divide-slate-700">
              {room.players.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span
                      title={p.online ? 'In the lobby' : 'Not connected'}
                      className={`h-2.5 w-2.5 rounded-full ${p.online ? 'bg-green-400' : 'bg-slate-600'}`}
                    />
                    <span className="text-white">
                      {p.name}
                      {p.id === user.id && <span className="text-slate-400"> (you)</span>}
                    </span>
                    <span className="text-xs text-indigo-300 bg-indigo-500/15 rounded px-2 py-0.5">
                      {p.rating}
                    </span>
                  </div>
                  {isHost && (
                    <button
                      onClick={() => kick(p)}
                      className="rounded-md border border-red-500/50 text-red-300 hover:bg-red-500/15 px-3 py-1 text-sm"
                    >
                      Kick
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {!isHost && (
            <p className="mt-6 text-sm text-slate-400">Waiting for the host to start the battle...</p>
          )}
        </div>
      </div>

      {isHost && <KickedPlayers roomCode={room.code} live={false} refreshKey={kickedVersion} onError={setLiveError} />}
    </div>
  )
}
