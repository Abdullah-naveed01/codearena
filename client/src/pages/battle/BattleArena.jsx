import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Editor from '@monaco-editor/react'
import '../../editor/monacoSetup.js'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
import { getSocket } from '../../socket/socket.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { SAMPLE_PROBLEM } from '../../constants/sampleProblem.js'
import { loadCode, loadLanguage, saveCode, saveLanguage } from '../../utils/codeStorage.js'
import CountdownTimer from '../../components/battle/CountdownTimer.jsx'
import ProblemPanel from '../../components/battle/ProblemPanel.jsx'

const EDITOR_OPTIONS = {
  fontSize: 14,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  automaticLayout: true, // resize with the window
  tabSize: 4,
  padding: { top: 12 },
}

export default function BattleArena() {
  const { code: rawCode } = useParams()
  const roomCode = rawCode.toUpperCase()
  const { user } = useAuth()
  const navigate = useNavigate()
  const problem = SAMPLE_PROBLEM // replaced by the AI-generated problem in M4

  const [room, setRoom] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [language, setLanguage] = useState(null)
  const [code, setCode] = useState('')
  const [timeUp, setTimeUp] = useState(false)

  // Saved code for a language, or that language's starter template
  const codeFor = useCallback(
    (lang) => loadCode(roomCode, user.id, lang) ?? problem.starterCode[lang],
    [roomCode, user.id, problem]
  )

  // 1. Load the room and check that we are a player in a live battle
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const r = (await api.get(`/rooms/${roomCode}`)).data.room
        if (cancelled) return

        // The host watches from the lobby; players only come here once the battle is live
        if (r.host.id === user.id || r.status === 'waiting') {
          return navigate(`/rooms/${roomCode}`, { replace: true })
        }
        if (r.status === 'ended') throw new Error('This battle has ended.')
        if (!r.players.some((p) => p.id === user.id)) throw new Error('You are not a player in this battle.')

        // Pick the last language used here, if the room still allows it
        const saved = loadLanguage(roomCode, user.id)
        const lang = r.settings.languages.includes(saved) ? saved : r.settings.languages[0]

        setLanguage(lang)
        setCode(codeFor(lang))
        setRoom(r)
      } catch (err) {
        if (!cancelled) setError(err.response ? parseApiError(err).message : err.message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [roomCode, user.id, navigate, codeFor])

  // 2. Listen for the host closing the room or kicking us
  useEffect(() => {
    if (!room) return
    const socket = getSocket()
    const leaveToDashboard = (message) => navigate('/dashboard', { replace: true, state: { notice: message } })

    const subscribe = () => socket.emit('lobby:subscribe', { code: roomCode })
    const onKicked = (p) => p.code === roomCode && leaveToDashboard(`You were removed from room ${roomCode} by the host.`)
    const onClosed = (p) => p.code === roomCode && leaveToDashboard(`Room ${roomCode} was closed by the host.`)
    const onConnectError = () => setNotice('Live connection lost. Retrying... (your code is still saved)')
    const onConnect = () => {
      setNotice('')
      subscribe()
    }

    socket.on('connect', onConnect)
    socket.on('connect_error', onConnectError)
    socket.on('lobby:kicked', onKicked)
    socket.on('lobby:closed', onClosed)
    if (socket.connected) subscribe()

    return () => {
      socket.emit('lobby:unsubscribe', { code: roomCode })
      socket.off('connect', onConnect)
      socket.off('connect_error', onConnectError)
      socket.off('lobby:kicked', onKicked)
      socket.off('lobby:closed', onClosed)
    }
  }, [room, roomCode, navigate])

  const handleTimeUp = useCallback(() => setTimeUp(true), [])

  const changeLanguage = (lang) => {
    setLanguage(lang)
    setCode(codeFor(lang))
    saveLanguage(roomCode, user.id, lang)
  }

  const changeCode = (value = '') => {
    setCode(value)
    saveCode(roomCode, user.id, language, value)
  }

  const resetCode = () => {
    if (!window.confirm('Replace your code with the starter template?')) return
    changeCode(problem.starterCode[language])
  }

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
    return <p className="text-center text-slate-400 mt-20">Loading battle...</p>
  }

  const judgeNotReady = 'Available once the judge is connected'

  return (
    // Fill the screen below the 3.5rem navbar
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      {/* Top bar: room, timer, language and actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2 bg-slate-800 border-b border-slate-700">
        <div className="text-sm text-slate-400">
          Room <span className="font-mono text-white">{room.code}</span>
        </div>

        <CountdownTimer endsAt={room.endsAt} serverTime={room.serverTime} onExpire={handleTimeUp} />

        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            disabled={timeUp}
            aria-label="Language"
            className="rounded-md bg-slate-900 border border-slate-600 px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {room.settings.languages.map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]}
              </option>
            ))}
          </select>
          <button
            onClick={resetCode}
            disabled={timeUp}
            className="rounded-md border border-slate-600 hover:bg-slate-700 disabled:opacity-50 px-3 py-1.5 text-sm text-slate-300"
          >
            Reset
          </button>
          <button
            disabled
            title={judgeNotReady}
            className="rounded-md bg-slate-600 px-4 py-1.5 text-sm font-medium text-white opacity-50 cursor-not-allowed"
          >
            Run
          </button>
          <button
            disabled
            title={judgeNotReady}
            className="rounded-md bg-green-600 px-4 py-1.5 text-sm font-medium text-white opacity-50 cursor-not-allowed"
          >
            Submit
          </button>
        </div>
      </div>

      {(notice || timeUp) && (
        <div className="px-4 py-2 text-sm bg-yellow-500/15 border-b border-yellow-500/40 text-yellow-200">
          {timeUp ? "Time's up! The editor is now read-only." : notice}
        </div>
      )}

      {/* Problem on the left, editor on the right (stacked on small screens) */}
      <div className="flex flex-col lg:flex-row flex-1 min-h-0">
        <div className="h-2/5 lg:h-auto lg:w-2/5 border-b lg:border-b-0 lg:border-r border-slate-700 bg-slate-800/50">
          <ProblemPanel problem={problem} />
        </div>
        <div className="flex-1 min-h-0 min-w-0">
          <Editor
            height="100%"
            theme="vs-dark"
            language={language}
            value={code}
            onChange={changeCode}
            options={{ ...EDITOR_OPTIONS, readOnly: timeUp }}
            loading={<p className="text-slate-400">Loading editor...</p>}
          />
        </div>
      </div>
    </div>
  )
}
