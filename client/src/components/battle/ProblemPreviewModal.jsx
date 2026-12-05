import { Database, Play, RefreshCw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import Alert from '../hud/Alert.jsx'
import { Pill } from '../hud/Badges.jsx'
import GlowButton from '../hud/GlowButton.jsx'
import HudOrb from '../hud/HudOrb.jsx'
import Modal, { ModalTitle } from '../hud/Modal.jsx'
import ProblemPanel from './ProblemPanel.jsx'

// Shown while the problem is on its way. ai: the AI is writing one (at most about 20 s, then the server
// shows a saved problem instead); otherwise it is a saved problem or one from the ready pool (instant).
function Loading({ ai }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <div role="status" className="flex flex-col items-center justify-center gap-4 px-6 py-14 text-center">
      <HudOrb className="h-28 w-28">
        {ai && <span className="font-display text-lg font-bold text-white tabular-nums">{seconds}s</span>}
      </HudOrb>
      <p className="font-medium text-white">
        {ai ? 'Getting a new AI problem and checking its test cases...' : 'Getting the problem...'}
      </p>
      {ai && (
        <>
          {/* Progress towards the ~20 s limit (display only) */}
          <div className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-hud-cyan/10" aria-hidden="true">
            <div
              className="h-full rounded-full bg-hud-cyan shadow-glow transition-[width] duration-1000 ease-linear"
              style={{ width: `${Math.min((seconds / 20) * 100, 100)}%` }}
            />
          </div>
          <p className="max-w-md text-sm text-slate-400">
            Instant when one is ready in the pool. Otherwise at most about 20 seconds ({seconds} s): if the AI is
            slower, a saved problem is shown. Players cannot see the problem yet.
          </p>
        </>
      )}
    </div>
  )
}

const BADGES = {
  ai: { label: 'AI generated', tone: 'cyan', icon: Sparkles },
  fallback: { label: 'Saved problem', tone: 'amber', icon: Database },
  bank: { label: 'From problem bank', tone: 'muted', icon: Database },
}

/*
  The host's problem preview, before the battle starts (M4).
  preview: { problem, hiddenTestCount, origin ('ai' | 'bank'), notice } from POST /api/rooms/:code/problem/preview
  loading: null, 'open' (the room's problem), 'ai' (Regenerate) or 'bank' (another saved problem)
  aiRoom: the room's problem source is "New AI problem"
*/
export default function ProblemPreviewModal({
  preview,
  loading,
  aiRoom,
  starting,
  error,
  onUse,
  onRegenerate,
  onOtherSaved,
  onClose,
}) {
  const busy = Boolean(loading) || starting
  // Reopening refreshes quietly: the problem already shown stays until the answer comes
  const showLoading = loading && (!preview || loading !== 'open')
  const badge = preview && BADGES[preview.origin === 'ai' ? 'ai' : preview.notice ? 'fallback' : 'bank']
  const BadgeIcon = badge?.icon

  return (
    <Modal
      size="max-w-3xl"
      label="Problem preview"
      bodyClassName=""
      header={
        <div className="flex items-start justify-between gap-4">
          <ModalTitle title="Problem preview" subtitle={<span className="text-xs">Only you can see this. Players see the problem when the battle starts.</span>} />
          {badge && !showLoading && (
            <Pill tone={badge.tone} className="shrink-0">
              <BadgeIcon className="h-3 w-3" aria-hidden="true" />
              {badge.label}
            </Pill>
          )}
        </div>
      }
      footer={
        <>
          {error && <p className="mb-3 text-sm text-red-300">{error}</p>}
          <div className="flex flex-wrap justify-end gap-3">
            <GlowButton variant="ghost" onClick={onClose} disabled={starting}>
              Cancel
            </GlowButton>
            <GlowButton variant="secondary" icon={Database} onClick={onOtherSaved} disabled={busy} title="Another tested problem from the problem bank, at once">
              Other saved problem
            </GlowButton>
            <GlowButton variant="secondary" icon={RefreshCw} onClick={onRegenerate} disabled={busy} title="A new AI problem">
              Regenerate
            </GlowButton>
            <GlowButton variant="success" icon={Play} onClick={onUse} disabled={busy || !preview}>
              {starting ? 'Starting...' : 'Use this problem'}
            </GlowButton>
          </div>
        </>
      }
    >
      {showLoading ? (
        <Loading ai={loading === 'ai' || (loading === 'open' && aiRoom)} />
      ) : !preview ? (
        <p className="px-6 py-16 text-center text-slate-400">No problem yet. Click Regenerate to try again.</p>
      ) : (
        <>
          {preview.notice && (
            <Alert tone="warning" className="mx-6 mt-4">
              {preview.notice}
            </Alert>
          )}
          <ProblemPanel problem={preview.problem} />
          <p className="px-6 pb-4 text-sm text-slate-400">
            + {preview.hiddenTestCount} hidden test cases, checked by running a reference solution. They stay on the
            server.
          </p>
        </>
      )}
    </Modal>
  )
}
