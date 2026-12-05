import { useEffect, useState } from 'react'
import api, { parseApiError } from '../../api/client.js'
import ProblemPanel from '../battle/ProblemPanel.jsx'

// One problem as players see it, plus admin details (M12). Hidden tests are only counted, never shown.
export default function ProblemViewModal({ problemId, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get(`/admin/problems/${problemId}`)
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [problemId])

  // Escape closes it
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const d = data?.details
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Problem"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-slate-800 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-700 px-6 py-3">
          <p className="text-sm text-slate-400">Problem details</p>
          <button onClick={onClose} className="rounded px-2 text-xl text-slate-400 hover:text-white" aria-label="Close">
            ×
          </button>
        </div>
        {error && <p className="m-6 text-red-300">{error}</p>}
        {!data && !error && <p className="m-6 text-slate-400">Loading...</p>}
        {data && (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-b border-slate-700 px-6 py-4 text-sm sm:grid-cols-3">
              <Detail label="Source" value={d.source === 'ai' ? `AI${d.aiModel ? ` (${d.aiModel})` : ''}` : 'Built-in'} />
              <Detail label="Topic" value={data.problem.topic} />
              <Detail label="Hidden tests" value={d.hiddenTestCount} />
              <Detail label="Used in battles" value={d.battles} />
              <Detail label="Solved in practice by" value={`${d.practiceSolvers} users (${d.practiceSubmissions} submits)`} />
              <Detail label="Created" value={`${new Date(d.createdAt).toLocaleDateString()}${d.createdBy ? ` by ${d.createdBy}` : ''}`} />
              <Detail label="Status" value={[d.featured && '★ Featured', d.inPool && 'In AI ready pool (hidden from Practice)'].filter(Boolean).join(' · ') || 'Normal'} />
            </dl>
            <ProblemPanel problem={data.problem} />
          </div>
        )}
      </div>
    </div>
  )
}

function Detail({ label, value }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="text-slate-200">{value}</dd>
    </div>
  )
}
