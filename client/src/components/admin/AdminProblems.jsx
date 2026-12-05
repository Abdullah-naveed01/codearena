import { useCallback, useEffect, useState } from 'react'
import api, { parseApiError } from '../../api/client.js'
import usePagedList from '../../hooks/usePagedList.js'
import { DIFFICULTIES } from '../../constants/rooms.js'
import Pagination from './Pagination.jsx'
import ProblemViewModal from './ProblemViewModal.jsx'
import { BookOpen, Eye, Search, Star, Trash2 } from 'lucide-react'
import Alert from '../hud/Alert.jsx'
import { DifficultyBadge, Pill } from '../hud/Badges.jsx'
import EmptyState from '../hud/EmptyState.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import HudSelect from '../hud/HudSelect.jsx'
import { SkeletonRows } from '../hud/Skeleton.jsx'

const SEARCH_DELAY_MS = 300

// Problems tab: list, view, feature for Practice, delete
export default function AdminProblems() {
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [source, setSource] = useState('')
  const [featured, setFeatured] = useState('')
  const [page, setPage] = useState(1)
  const [viewingId, setViewingId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const { data, error, loading, reload } = usePagedList('/admin/problems', { search, difficulty, source, featured, page })
  const closeView = useCallback(() => setViewingId(null), [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed)
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [typed])

  const act = async (id, request) => {
    setBusyId(id)
    setActionError('')
    try {
      await request()
      await reload()
    } catch (err) {
      setActionError(parseApiError(err).message)
    } finally {
      setBusyId(null)
    }
  }

  const toggleFeatured = (p) => act(p.id, () => api.patch(`/admin/problems/${p.id}`, { featured: !p.featured }))

  const remove = (p) => {
    const used = p.timesUsed ? ` It was used in ${p.timesUsed} battle(s); their results stay.` : ''
    if (!window.confirm(`Delete "${p.title}"? Practice submissions for it are deleted too.${used} This cannot be undone.`)) return
    act(p.id, () => api.delete(`/admin/problems/${p.id}`))
  }

  const filterChanged = (setter) => (e) => {
    setter(e.target.value)
    setPage(1)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1 basis-56">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-hud-cyan/70" />
          <input
            type="search"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Search by title or topic..."
            aria-label="Search problems"
            className="hud-field h-10 w-full pl-9 pr-3 text-sm placeholder:text-slate-500"
          />
        </div>
        <HudSelect value={difficulty} onChange={filterChanged(setDifficulty)} aria-label="Difficulty" className="w-full sm:w-auto">
          <option value="">All difficulties</option>
          {DIFFICULTIES.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </HudSelect>
        <HudSelect value={source} onChange={filterChanged(setSource)} aria-label="Source" className="w-full sm:w-auto">
          <option value="">AI and built-in</option>
          <option value="ai">AI</option>
          <option value="builtin">Built-in</option>
        </HudSelect>
        <HudSelect value={featured} onChange={filterChanged(setFeatured)} aria-label="Featured" className="w-full sm:w-auto">
          <option value="">All problems</option>
          <option value="1">Featured only</option>
        </HudSelect>
      </div>

      {(error || actionError) && (
        <Alert tone="danger">{actionError || error}</Alert>
      )}

      <GlassPanel className={`overflow-hidden rounded-xl transition-opacity ${loading ? 'opacity-70' : ''}`} aria-busy={loading || undefined}>
        <div className="overflow-x-auto">
        <table className="hud-table">
          <thead>
            <tr>
              <th>Problem</th>
              <th>Difficulty</th>
              <th>Topic</th>
              <th>Source</th>
              <th>Battles</th>
              <th>Added</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data?.problems.map((p) => (
              <tr key={p.id}>
                <td className="min-w-52">
                  <button onClick={() => setViewingId(p.id)} className="text-left font-medium text-white hover:text-hud-cyan-soft hover:underline">
                    {p.title}
                  </button>
                  {p.featured && (
                    <Pill tone="amber" className="ml-2">
                      ★ Featured
                    </Pill>
                  )}
                  {p.inPool && (
                    <Pill tone="muted" title="An AI problem no room has used yet: hidden from Practice" className="ml-2">
                      Ready pool
                    </Pill>
                  )}
                </td>
                <td>
                  <DifficultyBadge difficulty={p.difficulty} />
                </td>
                <td className="text-slate-300">{p.topic}</td>
                <td>
                  <Pill tone={p.source === 'ai' ? 'purple' : 'cyan'}>{p.source === 'ai' ? 'AI' : 'Built-in'}</Pill>
                </td>
                <td className="font-display tabular-nums text-slate-200">{p.timesUsed}</td>
                <td className="whitespace-nowrap text-slate-400">{new Date(p.createdAt).toLocaleDateString()}</td>
                <td className="whitespace-nowrap text-right">
                  <div className="inline-flex gap-2">
                  <GlowButton variant="ghost" size="xs" icon={Eye} onClick={() => setViewingId(p.id)}>
                    View
                  </GlowButton>
                  <button
                    type="button"
                    onClick={() => toggleFeatured(p)}
                    disabled={busyId === p.id || (p.inPool && !p.featured)}
                    title={p.inPool ? 'Pool problems are hidden from Practice' : p.featured ? 'Remove from featured' : 'Show first in Practice'}
                    className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-lg border border-hud-amber/50 px-2.5 text-xs font-medium text-amber-300 transition-shadow hover:bg-hud-amber/15 hover:shadow-[0_0_12px_rgb(251_191_36/0.3)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {!p.featured && <Star className="h-3.5 w-3.5" aria-hidden="true" />}
                    {p.featured ? 'Unfeature' : 'Feature'}
                  </button>
                  <GlowButton variant="danger" size="xs" icon={Trash2} onClick={() => remove(p)} disabled={busyId === p.id}>
                    Delete
                  </GlowButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {!data && !error && (
          <div role="status" className="p-4">
            <span className="sr-only">Loading problems...</span>
            <SkeletonRows rows={6} />
          </div>
        )}
        {data && data.problems.length === 0 && <EmptyState icon={BookOpen} text="No problems match." className="py-10" />}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </GlassPanel>

      {viewingId && <ProblemViewModal problemId={viewingId} onClose={closeView} />}
    </div>
  )
}
