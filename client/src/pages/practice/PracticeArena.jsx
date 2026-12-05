import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Editor from '@monaco-editor/react'
import '../../editor/monacoSetup.js'
import { EDITOR_OPTIONS } from '../../editor/editorOptions.js'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
import { DIFFICULTY_STYLES, LANGUAGES, LANGUAGE_LABELS } from '../../constants/rooms.js'
import { VERDICTS } from '../../constants/verdicts.js'
import { loadCode, loadLanguage, saveCode, saveLanguage } from '../../utils/codeStorage.js'
import ProblemPanel from '../../components/battle/ProblemPanel.jsx'
import ResultPanel from '../../components/battle/ResultPanel.jsx'
import ReviewModal from '../../components/review/ReviewModal.jsx'
import usePracticeReview from '../../hooks/usePracticeReview.js'

// Practice submits the AI can review (M9)
const REVIEWABLE_VERDICTS = ['accepted', 'wrong_answer']

const backButtonClass = 'rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700'

// /practice/:problemId. A fresh arena for every problem (key), so nothing carries over to the next one.
export default function PracticeArenaPage() {
  const { problemId } = useParams()
  return <PracticeArena key={problemId} problemId={problemId} />
}

/*
  Solo practice (M10): the battle editor with Run and Submit, but no timer, no attempt limit and
  no rating change. Run uses the visible examples, Submit every test (hidden ones are judged on the
  server and never sent here). The code is kept in this browser per problem and language.
*/
function PracticeArena({ problemId }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const storageKey = `practice-${problemId}` // codeStorage keys: practice code never mixes with battle code

  const [problem, setProblem] = useState(null) // public fields only
  const [solved, setSolved] = useState(false)
  const [submissions, setSubmissions] = useState([]) // this user's last 10 practice submits, newest first
  const [loadError, setLoadError] = useState(null) // { status, message }
  const [tab, setTab] = useState('problem') // left panel: 'problem' | 'submissions'
  const [language, setLanguage] = useState(null)
  const [code, setCode] = useState('')
  const [judging, setJudging] = useState(null) // 'run' | 'submit' | null
  const [result, setResult] = useState(null) // { type: 'run' | 'submit', data } or { type: 'error', message }
  const [next, setNext] = useState(undefined) // next unsolved problem after an Accepted (null: none left)
  // M9: "Get AI Review" for the latest Accepted / Wrong Answer submit (at most a few a day)
  const [reviewTarget, setReviewTarget] = useState(null) // that submission
  const [reviewLimit, setReviewLimit] = useState({ left: null, daily: 5 })
  const [reviewOpen, setReviewOpen] = useState(false)
  const aiReview = usePracticeReview(reviewTarget?.id ?? null, reviewLimit.left)

  useEffect(() => {
    let cancelled = false
    api
      .get(`/practice/problems/${problemId}`)
      .then(({ data }) => {
        if (cancelled) return
        const saved = loadLanguage(storageKey, user.id)
        const lang = LANGUAGES.some((l) => l.value === saved) ? saved : 'javascript'
        setProblem(data.problem)
        setSolved(data.solved)
        setSubmissions(data.submissions)
        setReviewLimit({ left: data.aiReviewsLeft, daily: data.aiReviewDailyLimit })
        setLanguage(lang)
        setCode(loadCode(storageKey, user.id, lang) ?? data.problem.starterCode[lang] ?? '')
      })
      .catch((err) => !cancelled && setLoadError({ status: err.response?.status, message: parseApiError(err).message }))
    return () => {
      cancelled = true
    }
  }, [problemId, storageKey, user.id])

  const switchTo = (lang, newCode) => {
    setLanguage(lang)
    setCode(newCode)
    saveLanguage(storageKey, user.id, lang)
    saveCode(storageKey, user.id, lang, newCode)
  }

  const changeLanguage = (lang) => switchTo(lang, loadCode(storageKey, user.id, lang) ?? problem.starterCode[lang] ?? '')

  const changeCode = (value = '') => {
    setCode(value)
    saveCode(storageKey, user.id, language, value)
  }

  const resetCode = () => {
    if (window.confirm('Replace your code with the starter template?')) changeCode(problem.starterCode[language])
  }

  // "My Submissions": put an old submission's code back into the editor
  const loadSubmission = (s) => {
    if (s.code === code && s.language === language) return
    if (!window.confirm(`Replace the code in the editor with this ${LANGUAGE_LABELS[s.language]} submission?`)) return
    switchTo(s.language, s.code)
  }

  const judge = async (type) => {
    setJudging(type)
    setResult(null)
    setNext(undefined)
    setReviewTarget(null)
    try {
      const { data } = await api.post(`/practice/problems/${problemId}/${type}`, { language, code })
      setResult({ type, data: data.result })
      // Admins (M12): judged, but not saved and not counted anywhere (counted: false)
      if (type === 'submit' && data.counted !== false) {
        setSubmissions((list) => [data.submission, ...list].slice(0, 10))
        if (REVIEWABLE_VERDICTS.includes(data.submission.verdict)) setReviewTarget(data.submission)
        if (data.result.verdict === 'accepted') {
          setSolved(true)
          const res = await api.get(`/practice/problems/${problemId}/next`).catch(() => null)
          setNext(res?.data.next ?? null)
        }
      }
    } catch (err) {
      setResult({ type: 'error', message: parseApiError(err).message })
    } finally {
      setJudging(null)
    }
  }

  if (loadError) {
    const title =
      loadError.status === 409
        ? 'This problem is in use in a battle right now'
        : loadError.status === 404
          ? 'Problem not found'
          : 'Could not open this problem'
    const detail =
      loadError.status === 409
        ? 'It opens again for practice when the battle is over.'
        : loadError.status === 404
          ? 'It may have been removed, or the link is wrong.'
          : loadError.message
    return (
      <div className="mx-auto max-w-md space-y-4 px-4 py-20 text-center">
        <p className="text-xl font-semibold text-white">{title}</p>
        <p className="text-slate-400">{detail}</p>
        <button onClick={() => navigate('/practice')} className="rounded-md bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-500">
          ← Back to Practice
        </button>
      </div>
    )
  }
  if (!problem) return <p className="mt-20 text-center text-slate-400">Loading problem...</p>

  const busy = judging !== null
  // The "Solved!" banner: not for admins, whose submits are not saved (M12)
  const accepted = result?.type === 'submit' && result.data.verdict === 'accepted' && user.role !== 'admin'

  return (
    // Fill the screen below the 3.5rem navbar
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      {/* Top bar: back, title, difficulty, topic, solved */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-700 bg-slate-800 px-4 py-2">
        <button onClick={() => navigate('/practice')} className={backButtonClass}>
          ← Back to Practice
        </button>
        <h1 className="truncate text-lg font-semibold text-white">{problem.title}</h1>
        <span className={`rounded bg-slate-900 px-2 py-0.5 text-xs font-medium capitalize ${DIFFICULTY_STYLES[problem.difficulty]}`}>
          {problem.difficulty}
        </span>
        {problem.topic && <span className="rounded bg-slate-700 px-2 py-0.5 text-xs text-slate-300">{problem.topic}</span>}
        {solved && <span className="rounded bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-300">✓ Solved</span>}
        <span className="ml-auto hidden text-xs text-slate-500 md:inline">
          {user.role === 'admin'
            ? 'Admin: submits are judged but not saved or counted'
            : 'Practice: no timer · unlimited submits · rating not affected'}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left: Problem / My Submissions */}
        <div className="flex h-2/5 flex-col border-b border-slate-700 bg-slate-800/50 lg:h-auto lg:w-2/5 lg:border-r lg:border-b-0">
          <div className="flex shrink-0 border-b border-slate-700" role="tablist">
            {[
              ['problem', 'Problem'],
              ['submissions', `My Submissions (${submissions.length})`],
            ].map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`px-4 py-2.5 text-sm font-medium ${
                  tab === key ? 'border-b-2 border-indigo-400 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1">
            {tab === 'problem' ? (
              <ProblemPanel problem={problem} showHeader={false} />
            ) : (
              <SubmissionList submissions={submissions} onPick={loadSubmission} />
            )}
          </div>
        </div>

        {/* Right: toolbar, editor, result */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-end gap-2 border-b border-slate-700 bg-slate-800 px-3 py-2">
            <select
              value={language}
              onChange={(e) => changeLanguage(e.target.value)}
              disabled={busy}
              aria-label="Language"
              className="rounded-md border border-slate-600 bg-slate-900 px-3 py-1.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
            <button onClick={resetCode} disabled={busy} className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 disabled:opacity-50">
              Reset
            </button>
            <button
              onClick={() => judge('run')}
              disabled={busy}
              title="Run your code on the examples"
              className="rounded-md bg-slate-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {judging === 'run' ? 'Running...' : 'Run'}
            </button>
            <button
              onClick={() => judge('submit')}
              disabled={busy}
              title="Run your code on all tests, including hidden ones"
              className="rounded-md bg-green-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {judging === 'submit' ? 'Judging...' : 'Submit'}
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <Editor
              height="100%"
              theme="vs-dark"
              language={language}
              value={code}
              onChange={changeCode}
              options={EDITOR_OPTIONS}
              loading={<p className="text-slate-400">Loading editor...</p>}
            />
          </div>
          <div className="flex h-72 shrink-0 flex-col border-t border-slate-700 bg-slate-800">
            {accepted && <SolvedBanner next={next} total={result.data.total} onBack={() => navigate('/practice')} />}
            {reviewTarget && !busy && (
              <AiReviewBar
                review={aiReview.review}
                left={aiReview.left}
                daily={reviewLimit.daily}
                requesting={aiReview.requesting}
                error={reviewOpen ? '' : aiReview.error}
                onGet={async () => {
                  if (await aiReview.request()) setReviewOpen(true)
                }}
                onView={() => setReviewOpen(true)}
              />
            )}
            <div className="min-h-0 flex-1">
              <ResultPanel judging={judging} result={result} />
            </div>
          </div>
        </div>
      </div>

      {reviewOpen && reviewTarget && (
        <ReviewModal
          title={problem.title}
          subtitle="Practice"
          review={aiReview.review}
          error={aiReview.error}
          onRetry={aiReview.request}
          retrying={aiReview.requesting}
          onClose={() => setReviewOpen(false)}
        />
      )}
    </div>
  )
}

// After an Accepted or Wrong Answer submit (M9): ask the AI to review this submission
function AiReviewBar({ review, left, daily, requesting, error, onGet, onView }) {
  const status = review?.status
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-sm">
      {review && status !== 'failed' ? (
        <button onClick={onView} className="rounded-md bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500">
          {status === 'pending' ? 'Review loading...' : '✨ View AI Review'}
        </button>
      ) : (
        <button
          onClick={onGet}
          disabled={requesting || left === 0}
          className="rounded-md bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {requesting ? 'Asking the AI...' : status === 'failed' ? 'Review not available · Try again' : '✨ Get AI Review'}
        </button>
      )}
      <span className="text-slate-400">
        {left === null || left === undefined ? `${daily} free reviews a day` : `${left} of ${daily} left today`}
      </span>
      {error && <span className="text-red-300">{error}</span>}
    </div>
  )
}

// Shown after an Accepted submit
function SolvedBanner({ next, total, onBack }) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-green-500/40 bg-green-500/10 px-4 py-3">
      <p className="mr-auto text-lg font-bold text-green-300">
        Solved! <span className="text-sm font-normal text-slate-300">All {total} tests passed.</span>
      </p>
      {next === undefined ? (
        <span className="text-sm text-slate-400">Finding the next problem...</span>
      ) : next ? (
        <Link
          to={`/practice/${next.id}`}
          title={next.title}
          className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Next Unsolved Problem →
        </Link>
      ) : (
        <span className="text-sm text-slate-300">You have solved every problem in the bank!</span>
      )}
      <button onClick={onBack} className={backButtonClass}>
        Back to Practice
      </button>
    </div>
  )
}

// "My Submissions" tab: click one to load its code into the editor
function SubmissionList({ submissions, onPick }) {
  if (submissions.length === 0) {
    return <p className="p-6 text-sm text-slate-500">No submissions yet. Submit as often as you like: there is no limit.</p>
  }
  return (
    <ul className="h-full divide-y divide-slate-700/60 overflow-y-auto text-sm">
      {submissions.map((s) => (
        <li key={s.id}>
          <button
            onClick={() => onPick(s)}
            title="Load this code into the editor"
            className="w-full px-5 py-3 text-left hover:bg-slate-700/50"
          >
            <div className="flex items-center justify-between gap-3">
              <span className={`font-medium ${VERDICTS[s.verdict]?.color ?? 'text-white'}`}>{VERDICTS[s.verdict]?.label ?? s.verdict}</span>
              <span className="text-slate-300 tabular-nums">
                {s.passed}/{s.total} tests
              </span>
            </div>
            <div className="mt-0.5 flex justify-between text-xs text-slate-400">
              <span>{LANGUAGE_LABELS[s.language]}</span>
              <span>{new Date(s.submittedAt).toLocaleString()}</span>
            </div>
          </button>
        </li>
      ))}
    </ul>
  )
}
