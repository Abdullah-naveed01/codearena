import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'

/*
  HUD message box. tone: 'info' | 'success' | 'warning' | 'danger'.
  Pass role="alert" (or any other prop) as before; children is the message.
*/
const TONES = {
  info: { icon: Info, box: 'border-hud-cyan/35 bg-hud-cyan/10 text-cyan-100', iconClass: 'text-hud-cyan' },
  success: { icon: CheckCircle2, box: 'border-hud-green/40 bg-hud-green/10 text-emerald-100', iconClass: 'text-hud-green' },
  warning: { icon: AlertTriangle, box: 'border-hud-amber/40 bg-hud-amber/10 text-amber-100', iconClass: 'text-hud-amber' },
  danger: { icon: XCircle, box: 'border-hud-red/40 bg-hud-red/10 text-red-100', iconClass: 'text-hud-red' },
}

export default function Alert({ tone = 'info', className = '', children, icon = true, ...props }) {
  const t = TONES[tone] ?? TONES.info
  const Icon = t.icon
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${t.box} ${className}`} {...props}>
      {icon && <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${t.iconClass}`} aria-hidden="true" />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
