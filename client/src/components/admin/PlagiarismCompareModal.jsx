import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { FLAG_STATUS } from '../../constants/anticheat.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { VERDICTS } from '../../constants/verdicts.js'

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Compare submissions"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-slate-800 shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 px-6 py-3">
          {flag ? (
            <div>
              <p className="text-lg font-semibold text-white">
                <span className="text-red-300">{flag.similarity}% similar</span> · {flag.playerA.name} &amp; {flag.playerB.name}
              </p>
              <p className="text-sm text-slate-400">
                <Link to={`/rooms/${flag.code}/results`} className="text-indigo-400 hover:underline">
                  Room {flag.code}
                </Link>{' '}
                · {flag.problemTitle} · {LANGUAGE_LABELS[flag.language] ?? flag.language} ·{' '}
                <span className={`rounded px-2 py-0.5 text-xs ${FLAG_STATUS[flag.status].className}`}>{FLAG_STATUS[flag.status].label}</span>
              </p>
            </div>
          ) : (
            <p className="text-slate-400">Compare submissions</p>
          )}
          <div className="flex items-center gap-2">
            {flag && flag.status !== 'confirmed' && (
              <button
                onClick={() => review('confirmed')}
                disabled={saving}
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50"
              >
                Confirm cheating
              </button>
            )}
            {flag && flag.status !== 'dismissed' && (
              <button
                onClick={() => review('dismissed')}
                disabled={saving}
                className="rounded-md border border-slate-500 px-3 py-1.5 text-sm text-slate-200 hover:bg-slate-700 disabled:opacity-50"
              >
                Dismiss
              </button>
            )}
            {flag && flag.status !== 'open' && (
              <button onClick={() => review('open')} disabled={saving} className="px-2 text-sm text-indigo-400 hover:underline">
                Reopen
              </button>
            )}
            <button onClick={onClose} className="rounded px-2 text-xl text-slate-400 hover:text-white" aria-label="Close">
              ×
            </button>
          </div>
        </div>

        {error && <p className="m-6 text-red-300">{error}</p>}
        {!data && !error && <p className="m-6 text-slate-400">Loading...</p>}
        {data && (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-px overflow-y-auto bg-slate-700 md:grid-cols-2">
            <CodeColumn name={flag.playerA.name} userId={flag.playerA.id} submission={data.submissionA} />
            <CodeColumn name={flag.playerB.name} userId={flag.playerB.id} submission={data.submissionB} />
          </div>
        )}
      </div>
    </div>
  )
}

function CodeColumn({ name, userId, submission }) {
  return (
    <div className="flex min-w-0 flex-col bg-slate-900">
      <div className="border-b border-slate-700 px-4 py-2 text-sm">
        <Link to={`/profile/${userId}`} className="font-medium text-white hover:text-indigo-300">
          {name}
        </Link>
        {submission && (
          <span className="text-slate-400">
            {' '}
            · <span className={VERDICTS[submission.verdict]?.color}>{VERDICTS[submission.verdict]?.label ?? submission.verdict}</span> ·{' '}
            {submission.passed}/{submission.total} tests · {new Date(submission.submittedAt).toLocaleTimeString()}
            {submission.auto && ' · auto-submitted'}
          </span>
        )}
      </div>
      {submission ? (
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-5 text-slate-200">
          {submission.code.split('\n').map((line, i) => (
            <div key={i} className="flex">
              <span className="w-10 shrink-0 select-none pr-3 text-right text-slate-600">{i + 1}</span>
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
