import { useEffect, useState } from 'react'
import { VERDICTS } from '../../constants/verdicts.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'

/*
  An AI code review (M9) in a dialog.
  review: the review from the server ({ status, review, verdict, ... }), or null while it is being created.
  It updates by itself when the parent passes a newer review (review:update over Socket.io).
  onRetry: shows "Try again" when the review failed (only the player's own review).
  missing: there is no review and none is coming (a battle from before AI reviews existed).
*/
export default function ReviewModal({ title, subtitle, review, onClose, onRetry, retrying = false, error = '', missing = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const verdict = review && VERDICTS[review.verdict]
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI code review"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-slate-800 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-700 px-6 py-4">
          <div>
            <p className="flex items-center gap-2 text-xs uppercase tracking-wide text-indigo-300">
              ✨ AI Code Review
              {review?.status === 'ready' && review.quick && (
                <span
                  className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-slate-300"
                  title="The main AI model was busy or out of today's quota, so a smaller, faster model wrote this review. It may be less precise."
                >
                  Quick review (lite model)
                </span>
              )}
            </p>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            {(subtitle || review) && (
              <p className="text-sm text-slate-400">
                {subtitle}
                {review && (
                  <>
                    {subtitle && ' · '}
                    <span className={verdict?.color}>{verdict?.label ?? review.verdict}</span> · {review.passed}/{review.total} tests ·{' '}
                    {LANGUAGE_LABELS[review.language] ?? review.language}
                  </>
                )}
              </p>
            )}
          </div>
          <button onClick={onClose} className="rounded px-2 text-xl text-slate-400 hover:text-white" aria-label="Close">
            ×
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          {error && <p className="mb-4 rounded-md border border-red-500/40 bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</p>}
          {missing ? (
            <p className="py-8 text-center text-slate-400">There is no AI review for this submission (the battle ended before AI reviews were added).</p>
          ) : !review || review.status === 'pending' ? (
            <ReviewLoading position={review?.queuePosition} />
          ) : review.status === 'failed' ? (
            <div className="space-y-3 py-6 text-center">
              <p className="text-lg font-medium text-white">Review not available</p>
              <p className="text-sm text-slate-400">The AI could not write this review (it may be busy or out of today&apos;s free quota).</p>
              {onRetry && (
                <button
                  onClick={onRetry}
                  disabled={retrying}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {retrying ? 'Asking again...' : 'Try again'}
                </button>
              )}
            </div>
          ) : (
            <ReviewContent content={review.review} accepted={review.verdict === 'accepted'} />
          )}
        </div>
      </div>
    </div>
  )
}

function ReviewLoading({ position }) {
  return (
    <div className="space-y-2 py-8 text-center">
      <p className="animate-pulse text-lg text-slate-300">Review loading...</p>
      <p className="text-sm text-slate-500">
        The AI is reading the code{position > 1 ? ` (${position - 1} review${position > 2 ? 's' : ''} ahead)` : ''}. This page updates
        by itself.
      </p>
    </div>
  )
}

function Section({ title, children, className = '' }) {
  return (
    <section className={className}>
      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
      {children}
    </section>
  )
}

function Bullets({ items, marker, markerClass }) {
  return (
    <ul className="space-y-1.5 text-sm text-slate-200">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2">
          <span className={`shrink-0 ${markerClass}`}>{marker}</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

// The review itself. The hint is hidden until asked for, so the player can think first.
function ReviewContent({ content, accepted }) {
  const [showHint, setShowHint] = useState(false)
  return (
    <div className="space-y-5">
      {content.summary && <p className="text-slate-100">{content.summary}</p>}

      {content.good.length > 0 && (
        <Section title="What is good">
          <Bullets items={content.good} marker="✓" markerClass="text-green-400" />
        </Section>
      )}

      {!accepted && content.issues.length > 0 && (
        <Section title="What is wrong">
          <Bullets items={content.issues} marker="✗" markerClass="text-red-400" />
        </Section>
      )}

      <Section title="Complexity">
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="rounded-md bg-slate-900 px-3 py-2">
            <dt className="text-xs text-slate-500">Time</dt>
            <dd className="text-slate-200">{content.timeComplexity || '—'}</dd>
          </div>
          <div className="rounded-md bg-slate-900 px-3 py-2">
            <dt className="text-xs text-slate-500">Space</dt>
            <dd className="text-slate-200">{content.spaceComplexity || '—'}</dd>
          </div>
        </dl>
      </Section>

      {content.betterApproach && (
        <Section title="A better approach">
          <p className="text-sm text-slate-200">{content.betterApproach}</p>
        </Section>
      )}

      {content.hint && (
        <Section title="Hint">
          {showHint ? (
            <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">💡 {content.hint}</p>
          ) : (
            <button onClick={() => setShowHint(true)} className="rounded-md border border-amber-500/50 px-3 py-1 text-sm text-amber-300 hover:bg-amber-500/15">
              Show hint
            </button>
          )}
        </Section>
      )}

      <p className="text-xs text-slate-500">Written by AI: it can be wrong. It never shows the hidden tests.</p>
    </div>
  )
}
