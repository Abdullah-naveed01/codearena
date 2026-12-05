/*
  A small status pill with a (pulsing) dot, e.g. <StatusBadge tone="green">Server online</StatusBadge>
  tone: 'cyan' | 'green' | 'amber' | 'red' | 'muted'
  pulse: animate the dot (on by default; stops when the user prefers reduced motion)
*/
const TONES = {
  cyan: { dot: 'bg-hud-cyan', text: 'text-hud-cyan-soft', box: 'border-hud-cyan/30 bg-hud-cyan/10' },
  green: { dot: 'bg-hud-green', text: 'text-emerald-300', box: 'border-hud-green/30 bg-hud-green/10' },
  amber: { dot: 'bg-hud-amber', text: 'text-amber-300', box: 'border-hud-amber/30 bg-hud-amber/10' },
  red: { dot: 'bg-hud-red', text: 'text-red-300', box: 'border-hud-red/30 bg-hud-red/10' },
  muted: { dot: 'bg-slate-400', text: 'text-slate-300', box: 'border-slate-500/30 bg-slate-500/10' },
}

export default function StatusBadge({ tone = 'cyan', pulse = true, className = '', children }) {
  const t = TONES[tone] ?? TONES.cyan
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${t.box} ${t.text} ${className}`}>
      <span className="relative flex h-2 w-2" aria-hidden="true">
        {pulse && <span className={`absolute inline-flex h-full w-full rounded-full opacity-70 animate-hud-ping ${t.dot}`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${t.dot}`} />
      </span>
      {children}
    </span>
  )
}
