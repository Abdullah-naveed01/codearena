import { useCallback, useEffect, useState } from 'react'
import api, { parseApiError } from '../../api/client.js'
import usePagedList from '../../hooks/usePagedList.js'
import { DIFFICULTIES, DIFFICULTY_STYLES } from '../../constants/rooms.js'
import Pagination from './Pagination.jsx'
import ProblemViewModal from './ProblemViewModal.jsx'

const SEARCH_DELAY_MS = 300
const inputClass =
  'rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500'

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
        <input
          type="search"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Search by title or topic..."
          aria-label="Search problems"
          className={`${inputClass} min-w-56 flex-1`}
        />
        <select value={difficulty} onChange={filterChanged(setDifficulty)} aria-label="Difficulty" className={inputClass}>
          <option value="">All difficulties</option>
          {DIFFICULTIES.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
        <select value={source} onChange={filterChanged(setSource)} aria-label="Source" className={inputClass}>
          <option value="">AI and built-in</option>
          <option value="ai">AI</option>
          <option value="builtin">Built-in</option>
        </select>
        <select value={featured} onChange={filterChanged(setFeatured)} aria-label="Featured" className={inputClass}>
          <option value="">All problems</option>
          <option value="1">Featured only</option>
        </select>
      </div>

      {(error || actionError) && (
        <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-sm text-red-300">{actionError || error}</p>
      )}

      <div className={`overflow-x-auto rounded-xl bg-slate-800 shadow-lg ${loading ? 'opacity-70' : ''}`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3">Problem</th>
              <th className="px-4 py-3">Difficulty</th>
              <th className="px-4 py-3">Topic</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Battles</th>
              <th className="px-4 py-3">Added</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/60">
            {data?.problems.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <button onClick={() => setViewingId(p.id)} className="text-left font-medium text-white hover:text-indigo-300 hover:underline">
                    {p.title}
                  </button>
                  {p.featured && <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-300">★ Featured</span>}
                  {p.inPool && (
                    <span title="An AI problem no room has used yet: hidden from Practice" className="ml-2 rounded bg-slate-600/40 px-1.5 py-0.5 text-xs text-slate-300">
                      Ready pool
                    </span>
                  )}
                </td>
                <td className={`px-4 py-3 font-medium capitalize ${DIFFICULTY_STYLES[p.difficulty]}`}>{p.difficulty}</td>
                <td className="px-4 py-3 text-slate-300">{p.topic}</td>
                <td className="px-4 py-3 text-slate-300">{p.source === 'ai' ? 'AI' : 'Built-in'}</td>
                <td className="px-4 py-3 tabular-nums text-slate-300">{p.timesUsed}</td>
                <td className="px-4 py-3 text-slate-400">{new Date(p.createdAt).toLocaleDateString()}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <button onClick={() => setViewingId(p.id)} className="mr-2 rounded-md border border-slate-600 px-3 py-1 text-slate-300 hover:bg-slate-700">
                    View
                  </button>
                  <button
                    onClick={() => toggleFeatured(p)}
                    disabled={busyId === p.id || (p.inPool && !p.featured)}
                    title={p.inPool ? 'Pool problems are hidden from Practice' : p.featured ? 'Remove from featured' : 'Show first in Practice'}
                    className="mr-2 rounded-md border border-amber-500/50 px-3 py-1 text-amber-300 hover:bg-amber-500/15 disabled:opacity-40"
                  >
                    {p.featured ? 'Unfeature' : '★ Feature'}
                  </button>
                  <button
                    onClick={() => remove(p)}
                    disabled={busyId === p.id}
                    className="rounded-md border border-red-500/50 px-3 py-1 text-red-300 hover:bg-red-500/15 disabled:opacity-40"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && data.problems.length === 0 && <p className="p-6 text-sm text-slate-400">No problems match.</p>}
        {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}
      </div>

      {viewingId && <ProblemViewModal problemId={viewingId} onClose={closeView} />}
    </div>
  )
}
