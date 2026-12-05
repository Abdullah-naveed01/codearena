import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { DIFFICULTIES } from '../../constants/rooms.js'
import { loadPracticeArena } from './loadPracticeArena.js'
import { CheckCircle2, Dumbbell, Search, SearchX, Star } from 'lucide-react'
import Alert from '../../components/hud/Alert.jsx'
import { DifficultyBadge, Pill } from '../../components/hud/Badges.jsx'
import EmptyState from '../../components/hud/EmptyState.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import HudSelect from '../../components/hud/HudSelect.jsx'
import PageHeader from '../../components/hud/PageHeader.jsx'
import { SkeletonRows } from '../../components/hud/Skeleton.jsx'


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
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <PageHeader
        icon={Dumbbell}
        title="Practice"
        className=""
        subtitle={
          <>
            Solve saved problems on your own: no timer, no attempt limit, and your rating never changes.
            {problems && (
              <span className="text-slate-300">
                {' '}
                You have solved <span className="font-display text-hud-cyan-soft">{solvedCount}</span> of{' '}
                <span className="font-display text-white">{problems.length}</span>.
              </span>
            )}
          </>
        }
      />

      {/* Search and filters */}
      <GlassPanel brackets={false} className="flex flex-wrap gap-3 p-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or topic..."
            aria-label="Search problems"
            className="hud-field h-10 w-full pl-9 pr-3 text-sm placeholder:text-slate-500"
          />
        </div>
        <HudSelect value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty">
          <option value="">All difficulties</option>
          {DIFFICULTIES.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </HudSelect>
        <HudSelect value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic">
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </HudSelect>
        <HudSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Solved or unsolved">
          <option value="">Solved and unsolved</option>
          <option value="solved">Solved</option>
          <option value="unsolved">Unsolved</option>
        </HudSelect>
        <button
          type="button"
          onClick={() => setFeaturedOnly((v) => !v)}
          aria-pressed={featuredOnly}
          className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm transition-all ${
            featuredOnly
              ? 'border-hud-amber/60 bg-hud-amber/15 text-amber-300 shadow-[0_0_12px_rgb(251_191_36/0.25)]'
              : 'border-hud-cyan/20 text-slate-300 hover:border-hud-cyan/40'
          }`}
        >
          <Star className={`h-4 w-4 ${featuredOnly ? 'fill-current' : ''}`} aria-hidden="true" />
          Featured
        </button>
      </GlassPanel>

      {error && <Alert tone="danger">{error}</Alert>}
      {!problems && !error && (
        <GlassPanel className="p-6" role="status">
          <span className="sr-only">Loading problems...</span>
          <SkeletonRows rows={6} />
        </GlassPanel>
      )}

      {problems && (
        <GlassPanel className="overflow-x-auto">
          <table className="hud-table">
            <thead>
              <tr>
                <th className="w-12 !pl-6" aria-label="Solved" />
                <th>Problem</th>
                <th>Difficulty</th>
                <th className="!pr-6">Topic</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                // The whole row opens the problem; the title is also a real link (keyboard, new tab)
                <tr key={p.id} onClick={() => navigate(`/practice/${p.id}`)} className="group cursor-pointer">
                  <td className="!pl-6 text-center">
                    {p.solved && (
                      <span title="Solved" className="inline-flex text-hud-green drop-shadow-[0_0_6px_rgb(52_211_153)]">
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                        <span className="sr-only">✓</span>
                      </span>
                    )}
                  </td>
                  <td>
                    <Link
                      to={`/practice/${p.id}`}
                      onClick={(e) => e.stopPropagation()} // the row would open it a second time
                      className="font-medium text-white group-hover:text-hud-cyan-soft hover:underline"
                    >
                      {p.title}
                    </Link>
                    {p.featured && (
                      <Pill tone="amber" title="Featured by an admin" className="ml-2">
                        <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                        Featured
                      </Pill>
                    )}
                  </td>
                  <td>
                    <DifficultyBadge difficulty={p.difficulty} />
                  </td>
                  <td className="!pr-6 text-slate-300">{p.topic}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && (
            <EmptyState
              icon={problems.length === 0 ? Dumbbell : SearchX}
              title={problems.length === 0 ? 'No problems yet' : 'No problems match'}
              className="py-10"
              text={
                problems.length === 0 ? (
                  'No problems yet. Problems appear here once the AI has generated them for battles.'
                ) : (
                  <>
                    No problems match.{' '}
                    <button onClick={clearFilters} className="text-hud-cyan-soft hover:underline">
                      Clear the filters
                    </button>
                  </>
                )
              }
            />
          )}
        </GlassPanel>
      )}
    </div>
  )
}
