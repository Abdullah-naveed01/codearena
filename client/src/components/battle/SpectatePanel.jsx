import { useEffect, useState } from 'react'
import Editor from '@monaco-editor/react'
import '../../editor/monacoSetup.js'
import { EDITOR_OPTIONS } from '../../editor/editorOptions.js'
import { getSocket } from '../../socket/socket.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { PLAYER_STATUS } from '../../constants/battle.js'

// "updated 12 s ago"
function ago(date, now) {
  if (!date) return null
  const seconds = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000))
  if (seconds < 60) return `${seconds} s ago`
  return `${Math.floor(seconds / 60)} min ago`
}

/*
  Live spectate (host only, M11): a read-only editor with one player's code.
  The server sends the code once when the panel opens (spectate:watch), then again every time the
  player's editor saves it, about 1.5 s after they stop typing. Lazy-loaded: it brings in Monaco.
  player: the player's leaderboard entry (name, status, passed...).
*/
export default function SpectatePanel({ roomCode, player, onClose }) {
  const [draft, setDraft] = useState(null) // { language, source, savedAt }
  const [now, setNow] = useState(() => Date.now())
  const userId = player.userId

  useEffect(() => {
    const socket = getSocket()
    const watch = () => socket.emit('spectate:watch', { code: roomCode, userId })
    const onCode = (d) => {
      if (d.code === roomCode && d.userId === userId) setDraft(d)
    }
    socket.on('spectate:code', onCode)
    socket.on('connect', watch) // watch again after a reconnect
    if (socket.connected) watch()
    return () => {
      socket.emit('spectate:stop')
      socket.off('spectate:code', onCode)
      socket.off('connect', watch)
    }
  }, [roomCode, userId])

  // Keeps "updated ... ago" current
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Close with Escape. Listened to in the capture phase: the editor would otherwise swallow the key.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const status = PLAYER_STATUS[player.status]
  return (
    <aside
      aria-label={`${player.name}'s code`}
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-3xl flex-col border-l border-slate-700 bg-slate-900 shadow-2xl"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-800 px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Watching live · read-only</p>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <span
              title={player.online ? 'In the battle' : 'Not connected'}
              className={`h-2.5 w-2.5 rounded-full ${player.online ? 'bg-green-400' : 'bg-slate-600'}`}
            />
            {player.name}
            <span className={`rounded px-2 py-0.5 text-xs font-normal ${status.className}`}>{status.label}</span>
          </h2>
          <p className="text-sm text-slate-400">
            {draft?.language ? LANGUAGE_LABELS[draft.language] : 'No code yet'}
            {draft?.savedAt && ` · updated ${ago(draft.savedAt, now)}`} · {player.passed}/{player.total} tests passed
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700"
        >
          Close
        </button>
      </header>

      <div className="min-h-0 flex-1">
        {draft === null ? (
          <p className="p-6 text-slate-400">Loading code...</p>
        ) : !draft.source ? (
          <p className="p-6 text-slate-400">
            {player.name} has not typed anything yet. Their code appears here a moment after they start.
          </p>
        ) : (
          <Editor
            height="100%"
            theme="vs-dark"
            language={draft.language}
            value={draft.source}
            options={{ ...EDITOR_OPTIONS, readOnly: true, domReadOnly: true }}
            loading={<p className="text-slate-400">Loading editor...</p>}
          />
        )}
      </div>
    </aside>
  )
}
