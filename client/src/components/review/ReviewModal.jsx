import { useEffect, useState } from 'react'
import { VERDICTS } from '../../constants/verdicts.js'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import { AlertTriangle, CheckCircle2, Cpu, Lightbulb, Rocket, RotateCcw, Sparkles, XCircle } from 'lucide-react'
import Alert from '../hud/Alert.jsx'
import EmptyState from '../hud/EmptyState.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import HudOrb from '../hud/HudOrb.jsx'
import Modal from '../hud/Modal.jsx'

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
    <Modal
      onBackdropClick={onClose}
      onClose={onClose}
      label="AI code review"
      size="lg"
      header={
        <>
          <p className="flex flex-wrap items-center gap-2 hud-label !text-hud-cyan-soft">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            AI Code Review
            {review?.status === 'ready' && review.quick && (
              <span
                className="rounded border border-slate-500/40 bg-slate-500/15 px-1.5 py-0.5 text-[10px] normal-case tracking-normal text-slate-300"
                title="The main AI model was busy or out of today's quota, so a smaller, faster model wrote this review. It may be less precise."
              >
                Quick review (lite model)
              </span>
            )}
          </p>
          <h2 className="mt-1 font-display text-lg font-semibold tracking-wide text-white">{title}</h2>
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
        </>
      }
    >
      {error && (
        <Alert tone="danger" className="mb-4">
          {error}
        </Alert>
      )}
      {missing ? (
        <EmptyState icon={Sparkles} text="There is no AI review for this submission (the battle ended before AI reviews were added)." className="py-8" />
      ) : !review || review.status === 'pending' ? (
        <ReviewLoading position={review?.queuePosition} />
      ) : review.status === 'failed' ? (
        <div className="space-y-3 py-6 text-center">
          <EmptyState
            icon={AlertTriangle}
            title="Review not available"
            text="The AI could not write this review (it may be busy or out of today's free quota)."
            className="py-0"
            action={
              onRetry && (
                <GlowButton onClick={onRetry} disabled={retrying} icon={RotateCcw}>
                  {retrying ? 'Asking again...' : 'Try again'}
                </GlowButton>
              )
            }
          />
        </div>
      ) : (
        <ReviewContent content={review.review} accepted={review.verdict === 'accepted'} />
      )}
    </Modal>
  )
}

function ReviewLoading({ position }) {
  return (
    <div role="status" className="flex flex-col items-center space-y-3 py-8 text-center">
      <HudOrb className="h-20 w-20" />
      <p className="animate-pulse font-display text-lg tracking-wide text-hud-cyan-soft">Review loading...</p>
      <p className="text-sm text-slate-500">
        The AI is reading the code{position > 1 ? ` (${position - 1} review${position > 2 ? 's' : ''} ahead)` : ''}. This page updates
        by itself.
      </p>
    </div>
  )
}

function Section({ title, icon: Icon, children, className = '' }) {
  return (
    <section className={className}>
      <h3 className="mb-2 flex items-center gap-1.5 hud-label !text-hud-cyan-soft">
        {Icon && <Icon className="h-3.5 w-3.5" aria-hidden="true" />}
        {title}
      </h3>
      {children}
    </section>
  )
}

function Bullets({ items, marker, markerClass }) {
  return (
    <ul className="space-y-2 text-sm text-slate-200">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2 rounded-md bg-hud-950/40 px-3 py-2">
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
      {content.summary && <p className="rounded-lg border-l-2 border-hud-cyan bg-hud-cyan/5 px-4 py-3 text-slate-100">{content.summary}</p>}

      {content.good.length > 0 && (
        <Section title="What is good" icon={CheckCircle2}>
          <Bullets items={content.good} marker="✓" markerClass="text-emerald-400" />
        </Section>
      )}

      {!accepted && content.issues.length > 0 && (
        <Section title="What is wrong" icon={XCircle}>
          <Bullets items={content.issues} marker="✗" markerClass="text-red-400" />
        </Section>
      )}

      <Section title="Complexity" icon={Cpu}>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-hud-cyan/15 bg-hud-950/60 px-3 py-2">
            <dt className="hud-label">Time</dt>
            <dd className="mt-0.5 font-mono text-sm text-slate-100">{content.timeComplexity || '—'}</dd>
          </div>
          <div className="rounded-lg border border-hud-cyan/15 bg-hud-950/60 px-3 py-2">
            <dt className="hud-label">Space</dt>
            <dd className="mt-0.5 font-mono text-sm text-slate-100">{content.spaceComplexity || '—'}</dd>
          </div>
        </dl>
      </Section>

      {content.betterApproach && (
        <Section title="A better approach" icon={Rocket}>
          <p className="text-sm text-slate-200">{content.betterApproach}</p>
        </Section>
      )}

      {content.hint && (
        <Section title="Hint" icon={Lightbulb}>
          {showHint ? (
            <p className="rounded-lg border border-hud-amber/40 bg-hud-amber/10 px-3 py-2 text-sm text-amber-100 shadow-[0_0_14px_rgb(251_191_36/0.15)]">💡 {content.hint}</p>
          ) : (
            <button onClick={() => setShowHint(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-hud-amber/50 px-3 py-1 text-sm text-amber-300 transition-shadow hover:bg-hud-amber/15 hover:shadow-[0_0_14px_rgb(251_191_36/0.3)]">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              Show hint
            </button>
          )}
        </Section>
      )}

      <p className="border-t border-hud-cyan/10 pt-3 text-xs text-slate-400">Written by AI: it can be wrong. It never shows the hidden tests.</p>
    </div>
  )
}
