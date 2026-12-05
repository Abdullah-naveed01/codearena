import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { DIFFICULTIES, DIFFICULTY_STYLES } from '../../constants/rooms.js'
import { loadPracticeArena } from './loadPracticeArena.js'

const selectClass =
  'rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500'

// /practice: the problem bank. Filters and search run in the browser on the list from the server.
export default function PracticeList() {
  const navigate = useNavigate()
  const [problems, setProblems] = useState(null)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [topic, setTopic] = useState('')
  const [status, setStatus] = useState('') // '' | 'solved' | 'unsolved'
  const [featuredOnly, setFeaturedOnly] = useState(false) // M12: problems an admin featured

  // Start loading the arena (and its editor) now, so clicking a problem opens it straight away
  useEffect(() => {
    loadPracticeArena()
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get('/practice/problems')
      .then((res) => !cancelled && setProblems(res.data.problems))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [])

  // Every topic in the bank, for the topic filter (case-insensitive, sorted)
  const topics = useMemo(() => {
    const byKey = new Map()
    for (const p of problems ?? []) byKey.set(p.topic.toLowerCase(), byKey.get(p.topic.toLowerCase()) ?? p.topic)
    return [...byKey.values()].sort((a, b) => a.localeCompare(b))
  }, [problems])

  const shown = useMemo(() => {
    const words = search.trim().toLowerCase()
    return (problems ?? []).filter(
      (p) =>
        (!difficulty || p.difficulty === difficulty) &&
        (!topic || p.topic.toLowerCase() === topic.toLowerCase()) &&
        (!status || (status === 'solved') === p.solved) &&
        (!featuredOnly || p.featured) &&
        (!words || p.title.toLowerCase().includes(words) || p.topic.toLowerCase().includes(words))
    )
  }, [problems, search, difficulty, topic, status, featuredOnly])

  const solvedCount = problems?.filter((p) => p.solved).length ?? 0
  const clearFilters = () => {
    setSearch('')
    setDifficulty('')
    setTopic('')
    setStatus('')
    setFeaturedOnly(false)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold text-white">Practice</h1>
        <p className="text-sm text-slate-400">
          Solve saved problems on your own: no timer, no attempt limit, and your rating never changes.
          {problems && (
            <span className="text-slate-300">
              {' '}
              You have solved {solvedCount} of {problems.length}.
            </span>
          )}
        </p>
      </div>

      {/* Search and filters */}
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title or topic..."
          aria-label="Search problems"
          className={`${selectClass} min-w-56 flex-1`}
        />
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty" className={selectClass}>
          <option value="">All difficulties</option>
          {DIFFICULTIES.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
        <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" className={selectClass}>
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Solved or unsolved" className={selectClass}>
          <option value="">Solved and unsolved</option>
          <option value="solved">Solved</option>
          <option value="unsolved">Unsolved</option>
        </select>
        <button
          type="button"
          onClick={() => setFeaturedOnly((v) => !v)}
          aria-pressed={featuredOnly}
          className={`rounded-md border px-3 py-2 text-sm ${
            featuredOnly ? 'border-amber-400/60 bg-amber-500/15 text-amber-300' : 'border-slate-600 text-slate-300 hover:bg-slate-700'
          }`}
        >
          ★ Featured
        </button>
      </div>

      {error && <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-red-300">{error}</p>}
      {!problems && !error && <p className="text-slate-400">Loading problems...</p>}

      {problems && (
        <div className="overflow-x-auto rounded-xl bg-slate-800 shadow-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="w-12 px-6 py-3" aria-label="Solved" />
                <th className="px-4 py-3">Problem</th>
                <th className="px-4 py-3">Difficulty</th>
                <th className="px-6 py-3">Topic</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {shown.map((p) => (
                // The whole row opens the problem; the title is also a real link (keyboard, new tab)
                <tr
                  key={p.id}
                  onClick={() => navigate(`/practice/${p.id}`)}
                  className="cursor-pointer hover:bg-slate-700/50"
                >
                  <td className="px-6 py-3 text-center">
                    {p.solved && (
                      <span title="Solved" className="font-bold text-green-400">
                        ✓
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/practice/${p.id}`}
                      onClick={(e) => e.stopPropagation()} // the row would open it a second time
                      className="font-medium text-white hover:text-indigo-300 hover:underline"
                    >
                      {p.title}
                    </Link>
                    {p.featured && (
                      <span title="Featured by an admin" className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-300">
                        ★ Featured
                      </span>
                    )}
                  </td>
                  <td className={`px-4 py-3 font-medium capitalize ${DIFFICULTY_STYLES[p.difficulty]}`}>{p.difficulty}</td>
                  <td className="px-6 py-3 text-slate-300">{p.topic}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <p className="p-6 text-sm text-slate-400">
              {problems.length === 0 ? (
                'No problems yet. Problems appear here once the AI has generated them for battles.'
              ) : (
                <>
                  No problems match.{' '}
                  <button onClick={clearFilters} className="text-indigo-400 hover:underline">
                    Clear the filters
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
