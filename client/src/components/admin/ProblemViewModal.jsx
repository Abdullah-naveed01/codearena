import { useEffect, useState } from 'react'
import api, { parseApiError } from '../../api/client.js'
import ProblemPanel from '../battle/ProblemPanel.jsx'
import Alert from '../hud/Alert.jsx'
import Modal, { ModalTitle } from '../hud/Modal.jsx'
import { SkeletonRows } from '../hud/Skeleton.jsx'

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
    <Modal onBackdropClick={onClose} onClose={onClose} label="Problem" size="xl" bodyClassName="" header={<ModalTitle eyebrow="Admin" title="Problem details" />}>
      {error && (
        <Alert tone="danger" className="m-6">
          {error}
        </Alert>
      )}
      {!data && !error && (
        <div role="status" className="m-6">
          <span className="sr-only">Loading...</span>
          <SkeletonRows rows={4} />
        </div>
      )}
      {data && (
        <div>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-hud-cyan/15 bg-hud-950/40 px-6 py-4 text-sm min-[420px]:grid-cols-2 sm:grid-cols-3">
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
    </Modal>
  )
}

function Detail({ label, value }) {
  return (
    <div>
      <dt className="hud-label">{label}</dt>
      <dd className="mt-0.5 text-slate-200">{value}</dd>
    </div>
  )
}
