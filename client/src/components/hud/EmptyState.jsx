import { Inbox } from 'lucide-react'

/*
  A friendly empty state: an icon in a glowing ring, a title and an optional line / action.
  <EmptyState icon={Trophy} title="No battles yet" text="..." action={<GlowButton ... />} />
*/
export default function EmptyState({ icon: Icon = Inbox, title, text, action, className = 'py-12' }) {
  return (
    <div className={`flex flex-col items-center text-center ${className}`}>
      <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-hud-cyan/30 bg-hud-cyan/5 shadow-glow-sm">
        <span aria-hidden="true" className="absolute inset-1.5 rounded-full border border-dashed border-hud-cyan/25" />
        <Icon className="h-6 w-6 text-hud-cyan" aria-hidden="true" />
      </div>
      {title && <p className="font-display text-base font-semibold tracking-wide text-white">{title}</p>}
      {text && <div className="mt-1 max-w-sm text-sm text-slate-400">{text}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
