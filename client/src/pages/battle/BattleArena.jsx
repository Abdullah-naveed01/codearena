import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Editor from '@monaco-editor/react'
import '../../editor/monacoSetup.js'
import { EDITOR_OPTIONS } from '../../editor/editorOptions.js'
import useAuth from '../../hooks/useAuth.js'
import useBattle from '../../hooks/useBattle.js'
import api, { parseApiError } from '../../api/client.js'
import { getSocket } from '../../socket/socket.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { loadCode, loadLanguage, saveCode, saveLanguage } from '../../utils/codeStorage.js'
import CountdownTimer from '../../components/battle/CountdownTimer.jsx'
import Leaderboard from '../../components/battle/Leaderboard.jsx'
import ProblemPanel from '../../components/battle/ProblemPanel.jsx'
import ResultPanel from '../../components/battle/ResultPanel.jsx'
import useAntiCheat from '../../hooks/useAntiCheat.js'

// The code in the editor is sent to the server this long after the player stops typing.
// The server auto-submits it when time runs out, and gives it back if the player switches device.
const DRAFT_SAVE_DELAY_MS = 1500

export default function BattleArena() {
  const { code: rawCode } = useParams()
  const roomCode = rawCode.toUpperCase()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { battle, clockOffset, error: battleError, notice } = useBattle(roomCode)

  const [room, setRoom] = useState(null)
  const [problem, setProblem] = useState(null) // from the server, without hidden tests
  const [loadError, setLoadError] = useState('')
  const [language, setLanguage] = useState(null)
  const [code, setCode] = useState('')
  const [expired, setExpired] = useState(false) // our timer reached zero

  // Judge state: which action is running ('run' | 'submit' | null) and the last result
  const [judging, setJudging] = useState(null)
  const [result, setResult] = useState(null) // { type: 'run' | 'submit', data } or { type: 'error', message }

  // M12 anti-cheat: tab switches, window blurs and pastes are reported while the player is still coding
  const [editor, setEditor] = useState(null)
  const myStatus = battle?.leaderboard.find((p) => p.userId === user.id)?.status
  const stillCoding = battle?.status === 'live' && !expired && myStatus !== 'accepted' && myStatus !== 'out_of_attempts'
  const { warning, dismissWarning } = useAntiCheat({ roomCode, enabled: Boolean(room && stillCoding), editor })

  // 1. Send the latest code to the server (a short while after typing stops)
  const pendingDraft = useRef(null)
  const draftTimer = useRef(null)

  const sendDraft = useCallback(() => {
    clearTimeout(draftTimer.current)
    if (!pendingDraft.current) return
    getSocket().emit('battle:code', { code: roomCode, ...pendingDraft.current })
    pendingDraft.current = null
  }, [roomCode])

  const queueDraft = useCallback(
    (lang, source) => {
      pendingDraft.current = { language: lang, source }
      clearTimeout(draftTimer.current)
      draftTimer.current = setTimeout(sendDraft, DRAFT_SAVE_DELAY_MS)
    },
    [sendDraft]
  )

  // Leaving the page: send any code that was not sent yet
  useEffect(() => sendDraft, [sendDraft])

  // 2. Load the room, the problem and our saved code, and check that we are a player in this battle
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const r = (await api.get(`/rooms/${roomCode}`)).data.room
        if (cancelled) return

        if (r.host.id === user.id) return navigate(`/rooms/${roomCode}/host`, { replace: true })
        if (r.status === 'waiting') return navigate(`/rooms/${roomCode}`, { replace: true })
        if (!r.players.some((p) => p.id === user.id)) throw new Error('You are not a player in this battle.')

        const [problemRes, battleRes] = await Promise.all([
          api.get(`/rooms/${roomCode}/problem`),
          api.get(`/rooms/${roomCode}/battle`), // includes our code saved on the server
        ])
        if (cancelled) return
        const p = problemRes.data.problem
        const draft = battleRes.data.draft

        // Pick the language and code to start with. This browser's saved code comes first; otherwise
        // the code saved on the server (e.g. the player came back on another computer); otherwise the starter code.
        const allowed = r.settings.languages
        const lang = [loadLanguage(roomCode, user.id), draft?.language].find((l) => allowed.includes(l)) ?? allowed[0]
        const startCode =
          loadCode(roomCode, user.id, lang) ?? (draft?.language === lang ? draft.code : null) ?? p.starterCode[lang] ?? ''

        setProblem(p)
        setLanguage(lang)
        setCode(startCode)
        setRoom(r)
        queueDraft(lang, startCode) // make sure the server has it
      } catch (err) {
        if (!cancelled) setLoadError(err.response ? parseApiError(err).message : err.message)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [roomCode, user.id, navigate, queueDraft])

  // When our timer hits zero, send the latest code right away (the server waits a few seconds for it)
  const handleExpire = useCallback(() => {
    setExpired(true)
    sendDraft()
  }, [sendDraft])

  const changeLanguage = (lang) => {
    const newCode = loadCode(roomCode, user.id, lang) ?? problem.starterCode[lang] ?? ''
    setLanguage(lang)
    setCode(newCode)
    saveLanguage(roomCode, user.id, lang)
    queueDraft(lang, newCode)
  }

  const changeCode = (value = '') => {
    setCode(value)
    saveCode(roomCode, user.id, language, value)
    queueDraft(language, value)
  }

  const resetCode = () => {
    if (!window.confirm('Replace your code with the starter template?')) return
    changeCode(problem.starterCode[language])
  }

  // Run: the visible examples. Submit: every test, including the hidden ones.
  const judge = async (type) => {
    setJudging(type)
    setResult(null)
    try {
      const { data } = await api.post(`/rooms/${roomCode}/${type}`, { language, code })
      setResult({ type, data: data.result })
    } catch (err) {
      setResult({ type: 'error', message: parseApiError(err).message })
    } finally {
      setJudging(null)
    }
  }

  const error = loadError || battleError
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

  if (!room || !battle || language === null) {
    return <p className="text-center text-slate-400 mt-20">Loading battle...</p>
  }

  const timeUp = expired || battle.status !== 'live'

  // Our own row in the live leaderboard: attempts used and best result (the server keeps count)
  const me = battle.leaderboard.find((p) => p.userId === user.id)
  const attemptsLeft = Math.max(0, battle.maxAttempts - (me?.attempts ?? 0))
  const lastSubmitAccepted = result?.type === 'submit' && result.data.verdict === 'accepted'
  const solved = me?.bestVerdict === 'accepted' || lastSubmitAccepted
  // Out of attempts once the last submission has been judged
  const outOfAttempts = !solved && attemptsLeft === 0 && judging === null && me?.status !== 'judging'
  const finished = solved || outOfAttempts // the editor locks: nothing left to do but watch

  const locked = timeUp || finished
  const actionsDisabled = locked || judging !== null

  let banner = notice
  if (battle.status === 'finishing' && battle.endReason === 'all_finished') {
    banner = 'Every player has finished! The results will open in a moment.'
  } else if (battle.status === 'finishing') {
    banner = "Time's up! Judging the final submissions... the results will open in a moment."
  } else if (timeUp && !finished) {
    banner = `${battle.endReason === 'host_ended' ? 'The host ended the battle.' : "Time's up!"} Your latest code will be submitted automatically.`
  }

  return (
    // Fill the screen below the 3.5rem navbar
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      {/* Top bar: room, timer, language and actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-2 bg-slate-800 border-b border-slate-700">
        <div className="text-sm text-slate-400">
          Room <span className="font-mono text-white">{room.code}</span>
          <span
            className="ml-3 rounded bg-slate-700 px-2 py-0.5 text-xs text-slate-300"
            title="Switching tabs or windows and pasting code from outside the editor are recorded and shown to the host."
          >
            🛡 Anti-cheat on
          </span>
        </div>

        <CountdownTimer endsAt={battle.endsAt} clockOffset={clockOffset} onExpire={handleExpire} />

        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            disabled={actionsDisabled}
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
            disabled={actionsDisabled}
            className="rounded-md border border-slate-600 hover:bg-slate-700 disabled:opacity-50 px-3 py-1.5 text-sm text-slate-300"
          >
            Reset
          </button>
          <button
            onClick={() => judge('run')}
            disabled={actionsDisabled}
            title="Run your code on the examples"
            className="rounded-md bg-slate-600 hover:bg-slate-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-1.5 text-sm font-medium text-white"
          >
            {judging === 'run' ? 'Running...' : 'Run'}
          </button>
          <span
            className={`text-sm tabular-nums ${attemptsLeft === 0 ? 'text-red-400' : attemptsLeft === 1 ? 'text-yellow-400' : 'text-slate-400'}`}
            title="Submit attempts left. Run does not use an attempt."
          >
            Attempts left: {attemptsLeft}/{battle.maxAttempts}
          </span>
          <button
            onClick={() => {
              const last = attemptsLeft === 1 ? 'This is your last attempt. Submit anyway?' : null
              if (!last || window.confirm(last)) judge('submit')
            }}
            disabled={actionsDisabled}
            title="Run your code on all tests, including hidden ones"
            className="rounded-md bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-1.5 text-sm font-medium text-white"
          >
            {judging === 'submit' ? 'Judging...' : 'Submit'}
          </button>
        </div>
      </div>

      {banner && (
        <div className="px-4 py-2 text-sm bg-yellow-500/15 border-b border-yellow-500/40 text-yellow-200">{banner}</div>
      )}
      {warning && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 px-4 py-2 text-sm bg-red-500/15 border-b border-red-500/40 text-red-200"
        >
          <span>
            <strong>Warning:</strong>{' '}
            {warning.type === 'paste'
              ? 'you pasted code from outside the editor.'
              : 'you left the battle page.'}{' '}
            This was recorded and your host can see it ({warning.count} suspicious{' '}
            {warning.count === 1 ? 'event' : 'events'} so far).
          </span>
          <button onClick={dismissWarning} className="shrink-0 rounded border border-red-400/50 px-2 py-0.5 hover:bg-red-500/20">
            OK
          </button>
        </div>
      )}

      {/* Problem | editor with the result panel under it | leaderboard (stacked on small screens) */}
      <div className="flex flex-col lg:flex-row flex-1 min-h-0">
        <div className={`h-2/5 lg:h-auto ${finished ? 'lg:w-2/5' : 'lg:w-1/3'} border-b lg:border-b-0 lg:border-r border-slate-700 bg-slate-800/50`}>
          {finished ? (
            <FinishedPanel solved={solved} me={me} battle={battle} meId={user.id} />
          ) : (
            <ProblemPanel problem={problem} />
          )}
        </div>
        <div className="flex flex-col flex-1 min-h-0 min-w-0">
          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              theme="vs-dark"
              language={language}
              value={code}
              onChange={changeCode}
              onMount={setEditor}
              options={{ ...EDITOR_OPTIONS, readOnly: locked }}
              loading={<p className="text-slate-400">Loading editor...</p>}
            />
          </div>
          <div className="h-64 shrink-0 border-t border-slate-700 bg-slate-800">
            <ResultPanel judging={judging} result={result} />
          </div>
        </div>
        {!finished && (
          <div className="h-48 lg:h-auto lg:w-64 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-700 bg-slate-800/50">
            <Leaderboard leaderboard={battle.leaderboard} meId={user.id} maxAttempts={battle.maxAttempts} />
          </div>
        )}
      </div>
    </div>
  )
}

// Shown instead of the problem once the player is done: solved, or out of attempts
function FinishedPanel({ solved, me, battle, meId }) {
  return (
    <div className="h-full flex flex-col">
      <div
        className={`m-4 rounded-lg border px-5 py-4 ${
          solved ? 'bg-green-500/10 border-green-500/40' : 'bg-orange-500/10 border-orange-500/40'
        }`}
      >
        {solved ? (
          <>
            <p className="text-xl font-bold text-green-300">Solved! Waiting for other players...</p>
            <p className="text-sm text-slate-400 mt-1">
              You passed all {me?.total} tests. The results open when the battle ends.
            </p>
          </>
        ) : (
          <>
            <p className="text-xl font-bold text-orange-300">No attempts left</p>
            <p className="text-slate-300 mt-1">
              Your best result:{' '}
              <span className="font-semibold text-white">
                {me?.passed}/{me?.total}
              </span>{' '}
              tests passed
            </p>
            <p className="text-sm text-slate-400 mt-1">The results open when the battle ends.</p>
          </>
        )}
      </div>
      <div className="flex-1 min-h-0 border-t border-slate-700">
        <Leaderboard leaderboard={battle.leaderboard} meId={meId} maxAttempts={battle.maxAttempts} large />
      </div>
    </div>
  )
}
