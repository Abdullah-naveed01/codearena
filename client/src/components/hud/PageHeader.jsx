/*
  The heading row at the top of a page: optional icon, Orbitron title, subtitle, and actions on the right.
  <PageHeader icon={Trophy} title="Leaderboard" subtitle="..." actions={<GlowButton .../>} />
*/
export default function PageHeader({ icon: Icon, eyebrow, title, subtitle, actions, className = 'mb-6' }) {
  return (
    <div className={`flex flex-wrap items-end justify-between gap-4 ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-hud-cyan/30 bg-hud-cyan/10 text-hud-cyan shadow-glow-sm sm:flex">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && <p className="hud-label !text-hud-cyan-soft">{eyebrow}</p>}
          <h1 className="font-display text-2xl font-bold tracking-wide text-white sm:text-3xl">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-slate-400">{subtitle}</div>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
