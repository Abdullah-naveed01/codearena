import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Editor from '@monaco-editor/react'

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
import { Code2, Play, RotateCcw, Send, ShieldCheck, Swords } from 'lucide-react'
import { EDITOR_THEME } from '../../editor/monacoSetup.js'
import Alert from '../../components/hud/Alert.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import HudSelect from '../../components/hud/HudSelect.jsx'
import { EditorSkeleton, PageSkeleton } from '../../components/hud/Skeleton.jsx'
import StatusBadge from '../../components/hud/StatusBadge.jsx'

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

  if (!room || !battle || language === null) {
    return <PageSkeleton label="Loading battle" className="mx-auto max-w-6xl px-4 py-8" />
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
    // Fill the screen between the app top bar (3.5rem) and the status strip (1.75rem)
    <div className="flex h-[calc(100dvh-5.25rem)] flex-col">
      {/* HUD bar: room, anti-cheat, timer, language and actions */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-hud-cyan/15 bg-hud-950/70 px-3 py-2 backdrop-blur sm:px-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Swords className="h-4 w-4 text-hud-cyan" aria-hidden="true" />
            Room <span className="font-display tracking-widest text-white">{room.code}</span>
          </span>
          <span title="Switching tabs or windows and pasting code from outside the editor are recorded and shown to the host.">
            <StatusBadge tone="green" pulse={false}>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Anti-cheat on
            </StatusBadge>
          </span>
        </div>

        <CountdownTimer endsAt={battle.endsAt} clockOffset={clockOffset} onExpire={handleExpire} />

        <div className="flex flex-wrap items-center gap-2">
          <HudSelect
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            disabled={actionsDisabled}
            aria-label="Language"
            className="w-36"
            selectClassName="h-9"
          >
            {room.settings.languages.map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_LABELS[lang]}
              </option>
            ))}
          </HudSelect>
          <GlowButton variant="ghost" size="sm" icon={RotateCcw} onClick={resetCode} disabled={actionsDisabled} className="border border-hud-cyan/15">
            Reset
          </GlowButton>
          <GlowButton variant="secondary" size="sm" icon={Play} onClick={() => judge('run')} disabled={actionsDisabled} title="Run your code on the examples">
            {judging === 'run' ? 'Running...' : 'Run'}
          </GlowButton>
          <span
            className={`rounded-md border px-2 py-1 font-display text-xs tabular-nums ${
              attemptsLeft === 0
                ? 'border-hud-red/40 text-red-300'
                : attemptsLeft === 1
                  ? 'border-hud-amber/40 text-amber-300'
                  : 'border-hud-cyan/20 text-slate-300'
            }`}
            title="Submit attempts left. Run does not use an attempt."
          >
            <span className="font-sans">Attempts left:</span> {attemptsLeft}/{battle.maxAttempts}
          </span>
          <GlowButton
            variant="success"
            size="sm"
            icon={Send}
            onClick={() => {
              const last = attemptsLeft === 1 ? 'This is your last attempt. Submit anyway?' : null
              if (!last || window.confirm(last)) judge('submit')
            }}
            disabled={actionsDisabled}
            title="Run your code on all tests, including hidden ones"
          >
            {judging === 'submit' ? 'Judging...' : 'Submit'}
          </GlowButton>
        </div>
      </div>

      {banner && <div className="border-b border-hud-amber/40 bg-hud-amber/10 px-4 py-2 text-sm text-amber-100">{banner}</div>}
      {warning && (
        <div role="alert" className="flex items-center justify-between gap-4 border-b border-hud-red/40 bg-hud-red/15 px-4 py-2 text-sm text-red-100">
          <span>
            <strong>Warning:</strong>{' '}
            {warning.type === 'paste' ? 'you pasted code from outside the editor.' : 'you left the battle page.'} This was recorded and your host
            can see it ({warning.count} suspicious {warning.count === 1 ? 'event' : 'events'} so far).
          </span>
          <button onClick={dismissWarning} className="shrink-0 rounded border border-red-300/50 px-2 py-0.5 hover:bg-hud-red/20">
            OK
          </button>
        </div>
      )}

      {/* Left: problem with the live leaderboard under it. Right: editor with the result panel under it. */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          className={`flex h-2/5 flex-col border-b border-hud-cyan/15 bg-hud-900/60 lg:h-auto lg:border-b-0 lg:border-r ${finished ? 'lg:w-2/5' : 'lg:w-[38%]'}`}
        >
          {finished ? (
            <FinishedPanel solved={solved} me={me} battle={battle} meId={user.id} />
          ) : (
            <>
              <div className="min-h-0 flex-1">
                <ProblemPanel problem={problem} />
              </div>
              <div className="h-32 shrink-0 border-t border-hud-cyan/15 bg-hud-950/40 lg:h-[34%]">
                <Leaderboard leaderboard={battle.leaderboard} meId={user.id} maxAttempts={battle.maxAttempts} />
              </div>
            </>
          )}
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b border-hud-cyan/10 bg-hud-950/80 px-4 py-1.5 text-xs text-slate-400">
            <Code2 className="h-3.5 w-3.5 text-hud-cyan" aria-hidden="true" />
            <span className="font-mono">{LANGUAGE_LABELS[language]}</span>
            {locked && <span className="ml-auto text-amber-300">Read-only</span>}
          </div>
          <div className="min-h-0 flex-1 bg-[#060e1f]">
            <Editor
              height="100%"
              theme={EDITOR_THEME}
              language={language}
              value={code}
              onChange={changeCode}
              onMount={setEditor}
              options={{ ...EDITOR_OPTIONS, readOnly: locked }}
              loading={<EditorSkeleton />}
            />
          </div>
          <div className="h-64 shrink-0 border-t border-hud-cyan/15 bg-hud-900/80">
            <ResultPanel judging={judging} result={result} />
          </div>
        </div>
      </div>
    </div>
  )
}

// Shown instead of the problem once the player is done: solved, or out of attempts
function FinishedPanel({ solved, me, battle, meId }) {
  return (
    <div className="flex h-full flex-col">
      <div
        className={`m-4 rounded-lg border px-5 py-4 ${
          solved ? 'border-hud-green/50 bg-hud-green/10 shadow-[0_0_24px_rgb(52_211_153/0.2)]' : 'border-orange-400/50 bg-orange-500/10'
        }`}
      >
        {solved ? (
          <>
            <p className="font-display text-xl font-bold tracking-wide text-emerald-300">Solved! Waiting for other players...</p>
            <p className="mt-1 text-sm text-slate-300">You passed all {me?.total} tests. The results open when the battle ends.</p>
          </>
        ) : (
          <>
            <p className="font-display text-xl font-bold tracking-wide text-orange-300">No attempts left</p>
            <p className="mt-1 text-slate-200">
              Your best result:{' '}
              <span className="font-display font-semibold text-white">
                {me?.passed}/{me?.total}
              </span>{' '}
              tests passed
            </p>
            <p className="mt-1 text-sm text-slate-400">The results open when the battle ends.</p>
          </>
        )}
      </div>
      <div className="min-h-0 flex-1 border-t border-hud-cyan/15">
        <Leaderboard leaderboard={battle.leaderboard} meId={meId} maxAttempts={battle.maxAttempts} large />
      </div>
    </div>
  )
}
