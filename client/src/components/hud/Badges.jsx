import { VERDICTS } from '../../constants/verdicts.js'

/*
  Small HUD badges shared by many pages.
  <VerdictBadge verdict="accepted" />, <DifficultyBadge difficulty="hard" />, <RoleBadge role="host" />,
  <Pill tone="cyan">text</Pill>
*/
const PILL_TONES = {
  cyan: 'border-hud-cyan/35 bg-hud-cyan/10 text-hud-cyan-soft',
  green: 'border-hud-green/40 bg-hud-green/10 text-emerald-300',
  amber: 'border-hud-amber/40 bg-hud-amber/10 text-amber-300',
  red: 'border-hud-red/40 bg-hud-red/10 text-red-300',
  orange: 'border-orange-400/40 bg-orange-400/10 text-orange-300',
  purple: 'border-purple-400/40 bg-purple-400/10 text-purple-300',
  muted: 'border-slate-500/30 bg-slate-500/10 text-slate-300',
}

export function Pill({ tone = 'cyan', className = '', children, ...props }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${PILL_TONES[tone] ?? PILL_TONES.cyan} ${className}`} {...props}>
      {children}
    </span>
  )
}

const VERDICT_TONES = {
  accepted: 'green',
  wrong_answer: 'red',
  time_limit_exceeded: 'amber',
  runtime_error: 'orange',
  compile_error: 'purple',
}

// The label comes from constants/verdicts.js (same text as before)
export function VerdictBadge({ verdict, className = '' }) {
  if (!verdict) return null
  return (
    <Pill tone={VERDICT_TONES[verdict] ?? 'muted'} className={className}>
      {VERDICTS[verdict]?.label ?? verdict}
    </Pill>
  )
}

const DIFFICULTY_TONES = { easy: 'green', medium: 'amber', hard: 'red' }

export function DifficultyBadge({ difficulty, children, className = '' }) {
  if (!difficulty) return null
  return (
    <Pill tone={DIFFICULTY_TONES[difficulty] ?? 'muted'} className={`capitalize ${className}`}>
      {children ?? difficulty}
    </Pill>
  )
}

const ROLE_TONES = { admin: 'red', host: 'purple', player: 'cyan' }
const ROLE_LABELS = { admin: 'Admin', host: 'Host', player: 'Player' }

export function RoleBadge({ role, className = '' }) {
  return (
    <Pill tone={ROLE_TONES[role] ?? 'muted'} className={className}>
      {ROLE_LABELS[role] ?? role}
    </Pill>
  )
}
