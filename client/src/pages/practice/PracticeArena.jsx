import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Editor from '@monaco-editor/react'
import '../../editor/monacoSetup.js'
import { EDITOR_OPTIONS } from '../../editor/editorOptions.js'
import useAuth from '../../hooks/useAuth.js'
import api, { parseApiError } from '../../api/client.js'
import { LANGUAGES, LANGUAGE_LABELS } from '../../constants/rooms.js'
import { VERDICTS } from '../../constants/verdicts.js'
import { loadCode, loadLanguage, saveCode, saveLanguage } from '../../utils/codeStorage.js'
import ProblemPanel from '../../components/battle/ProblemPanel.jsx'
import ResultPanel from '../../components/battle/ResultPanel.jsx'

// /practice/:problemId. A new arena for every problem (key), so nothing carries over between problems.
export default function PracticeArenaPage() {
  const { problemId } = useParams()
  return <PracticeArena key={problemId} problemId={problemId} />
}

/*
  Solo practice (M10): the battle editor with Run and Submit, but no timer, no attempt limit and
  no rating change. The code is kept in this browser per problem and language.
*/
function PracticeArena({ problemId }) {
  const { user } = useAuth()
  const storageKey = `practice-${problemId}` // codeStorage keys: practice code never mixes with battle code

  const [problem, setProblem] = useState(null) // from the server, without hidden tests
  const [solved, setSolved] = useState(false)
  const [submissions, setSubmissions] = useState([]) // recent practice submits, newest first
  const [loadError, setLoadError] = useState('')
  const [language, setLanguage] = useState(null)
  const [code, setCode] = useState('')
  const [judging, setJudging] = useState(null) // 'run' | 'submit' | null
  const [result, setResult] = useState(null) // { type: 'run' | 'submit', data } or { type: 'error', message }

  useEffect(() => {
    let cancelled = false
    api
      .get(`/practice/problems/${problemId}`)
      .then(({ data }) => {
        if (cancelled) return
        const lang = loadLanguage(storageKey, user.id) ?? 'javascript'
        setProblem(data.problem)
        setSolved(data.solved)
        setSubmissions(data.submissions)
        setLanguage(lang)
        setCode(loadCode(storageKey, user.id, lang) ?? data.problem.starterCode[lang] ?? '')
      })
      .catch((err) => !cancelled && setLoadError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [problemId, storageKey, user.id])

  const changeLanguage = (lang) => {
    setLanguage(lang)
    setCode(loadCode(storageKey, user.id, lang) ?? problem.starterCode[lang] ?? '')
    saveLanguage(storageKey, user.id, lang)
  }

  const changeCode = (value = '') => {
    setCode(value)
    saveCode(storageKey, user.id, language, value)
  }

  const resetCode = () => {
    if (window.confirm('Replace your code with the starter template?')) changeCode(problem.starterCode[language])
  }

  // Run: the visible examples. Submit: every test, including the hidden ones (saved as a practice submit).
  const judge = async (type) => {
    setJudging(type)
    setResult(null)
    try {
      const { data } = await api.post(`/practice/problems/${problemId}/${type}`, { language, code })
      setResult({ type, data: data.result })
      if (type === 'submit') {
        setSubmissions((list) => [data.submission, ...list].slice(0, 10))
        if (data.result.verdict === 'accepted') setSolved(true)
      }
    } catch (err) {
      setResult({ type: 'error', message: parseApiError(err).message })
    } finally {
      setJudging(null)
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-red-300">{loadError}</p>
        <Link to="/practice" className="mt-6 inline-block text-indigo-400 hover:underline">
          Back to Practice
        </Link>
      </div>
    )
  }
  if (!problem) return <p className="mt-20 text-center text-slate-400">Loading problem...</p>

  const busy = judging !== null

  return (
    // Fill the screen below the 3.5rem navbar
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-700 bg-slate-800 px-4 py-2">
        <div className="flex items-center gap-3 text-sm">
          <Link to="/practice" className="text-indigo-400 hover:underline">
            ← Practice
          </Link>
          <span className="rounded bg-slate-700 px-2 py-0.5 text-xs uppercase tracking-wide text-slate-300">Practice mode</span>
          {solved && <span className="rounded bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-300">✓ Solved</span>}
          <span className="hidden text-slate-500 md:inline">No timer · unlimited submits · rating not affected</span>
        </div>

        <div className="flex items-center gap-2">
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
          <button
            onClick={resetCode}
            disabled={busy}
            className="rounded-md border border-slate-600 px-3 py-1.5 text-sm text-slate-300 hover:bg-slate-700 disabled:opacity-50"
          >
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
      </div>

      {/* Problem | editor with the result panel under it | your submissions (stacked on small screens) */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="h-2/5 border-b border-slate-700 bg-slate-800/50 lg:h-auto lg:w-1/3 lg:border-r lg:border-b-0">
          <ProblemPanel problem={problem} />
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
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
          <div className="h-64 shrink-0 border-t border-slate-700 bg-slate-800">
            <ResultPanel judging={judging} result={result} />
          </div>
        </div>
        <div className="h-40 shrink-0 overflow-y-auto border-t border-slate-700 bg-slate-800/50 lg:h-auto lg:w-60 lg:border-t-0 lg:border-l">
          <SubmissionList submissions={submissions} />
        </div>
      </div>
    </div>
  )
}

function SubmissionList({ submissions }) {
  return (
    <div>
      <h2 className="border-b border-slate-700 px-4 py-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
        Your submissions
      </h2>
      {submissions.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">None yet. Submit as often as you like.</p>
      ) : (
        <ul className="divide-y divide-slate-700/60 text-sm">
          {submissions.map((s) => (
            <li key={s.id} className="px-4 py-2.5">
              <p className={`font-medium ${VERDICTS[s.verdict]?.color ?? 'text-white'}`}>{VERDICTS[s.verdict]?.label ?? s.verdict}</p>
              <p className="text-xs text-slate-400 tabular-nums">
                {s.passed}/{s.total} tests · {LANGUAGE_LABELS[s.language]} · {new Date(s.submittedAt).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
