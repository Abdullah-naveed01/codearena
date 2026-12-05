import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { FLAG_STATUS } from '../../constants/anticheat.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { Check, RotateCcw, ShieldAlert, X } from 'lucide-react'
import Alert from '../hud/Alert.jsx'
import { Pill, VerdictBadge } from '../hud/Badges.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import Modal from '../hud/Modal.jsx'
import SimilarityBar from '../hud/SimilarityBar.jsx'
import { SkeletonRows } from '../hud/Skeleton.jsx'

const FLAG_TONES = { open: 'amber', confirmed: 'red', dismissed: 'muted' }

// The two flagged submissions side by side, with Confirm / Dismiss (M12, admins only)
export default function PlagiarismCompareModal({ flagId, onClose, onReviewed }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get(`/admin/flags/plagiarism/${flagId}`)
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [flagId])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const review = async (status) => {
    setSaving(true)
    try {
      await api.patch(`/admin/flags/plagiarism/${flagId}`, { status })
      setData((d) => ({ ...d, flag: { ...d.flag, status } }))
      onReviewed()
    } catch (err) {
      setError(parseApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  const flag = data?.flag
  return (
    <Modal
      onBackdropClick={onClose}
      onClose={onClose}
      label="Compare submissions"
      size="full"
      bodyClassName=""
      header={
        <div className="flex flex-wrap items-center justify-between gap-3">
          {flag ? (
            <div className="min-w-0">
              <p className="hud-label flex items-center gap-1.5 !text-red-300">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Plagiarism flag
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold text-white">
                <SimilarityBar value={flag.similarity} label={`${flag.similarity}% similar`} className="w-48" />
                <span>
                  {flag.playerA.name} <span className="text-slate-500">&amp;</span> {flag.playerB.name}
                </span>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-slate-400">
                <Link to={`/rooms/${flag.code}/results`} className="font-mono text-hud-cyan-soft hover:underline">
                  Room {flag.code}
                </Link>{' '}
                · {flag.problemTitle} · {LANGUAGE_LABELS[flag.language] ?? flag.language} ·{' '}
                <Pill tone={FLAG_TONES[flag.status]}>{FLAG_STATUS[flag.status].label}</Pill>
              </p>
            </div>
          ) : (
            <p className="font-display text-lg tracking-wide text-white">Compare submissions</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {flag && flag.status !== 'confirmed' && (
              <GlowButton variant="danger" size="sm" icon={Check} onClick={() => review('confirmed')} disabled={saving}>
                Confirm cheating
              </GlowButton>
            )}
            {flag && flag.status !== 'dismissed' && (
              <GlowButton variant="ghost" size="sm" icon={X} onClick={() => review('dismissed')} disabled={saving}>
                Dismiss
              </GlowButton>
            )}
            {flag && flag.status !== 'open' && (
              <button
                onClick={() => review('open')}
                disabled={saving}
                className="inline-flex items-center gap-1 px-2 text-sm text-hud-cyan-soft hover:underline disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reopen
              </button>
            )}
          </div>
        </div>
      }
    >
      {error && (
        <Alert tone="danger" className="m-6">
          {error}
        </Alert>
      )}
      {!data && !error && (
        <div role="status" className="m-6">
          <span className="sr-only">Loading...</span>
          <SkeletonRows rows={6} />
        </div>
      )}
      {data && (
        <div className="grid grid-cols-1 gap-px bg-hud-cyan/15 md:grid-cols-2">
          <CodeColumn name={flag.playerA.name} userId={flag.playerA.id} submission={data.submissionA} />
          <CodeColumn name={flag.playerB.name} userId={flag.playerB.id} submission={data.submissionB} />
        </div>
      )}
    </Modal>
  )
}

function CodeColumn({ name, userId, submission }) {
  return (
    <div className="flex min-w-0 flex-col bg-hud-950">
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-b border-hud-cyan/15 bg-hud-900/80 px-4 py-2 text-sm">
        <Link to={`/profile/${userId}`} className="font-medium text-white hover:text-hud-cyan-soft">
          {name}
        </Link>
        {submission && (
          <span className="text-slate-400">
            {' '}
            · <VerdictBadge verdict={submission.verdict} /> ·{' '}
            {submission.passed}/{submission.total} tests · {new Date(submission.submittedAt).toLocaleTimeString()}
            {submission.auto && ' · auto-submitted'}
          </span>
        )}
      </div>
      {submission ? (
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-5 text-slate-200">
          {submission.code.split('\n').map((line, i) => (
            <div key={i} className="flex">
              <span className="w-10 shrink-0 select-none pr-3 text-right text-slate-500">{i + 1}</span>
              <span className="whitespace-pre">{line}</span>
            </div>
          ))}
        </pre>
      ) : (
        <p className="p-4 text-sm text-slate-400">This submission no longer exists.</p>
      )}
    </div>
  )
}
