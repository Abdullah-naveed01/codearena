import { Code2, Crown, Swords, Trophy } from 'lucide-react'
import { LANGUAGE_LABELS } from '../../constants/rooms.js'
import AnimatedNumber from '../hud/AnimatedNumber.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import StatRing from '../hud/StatRing.jsx'

function Card({ label, value, hint, icon: Icon }) {
  return (
    <GlassPanel brackets={false} className="p-4">
      <p className="hud-label flex items-center gap-1.5">
        {Icon && <Icon className="h-3.5 w-3.5 text-hud-cyan" aria-hidden="true" />}
        {label}
      </p>
      <p className="mt-1.5 font-display text-2xl font-bold text-white tabular-nums">{typeof value === 'number' ? <AnimatedNumber value={value} /> : value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </GlassPanel>
  )
}

// stats: from GET /api/users/:id. Percentages are shown as rings, counts as counters.
export default function StatsCards({ stats }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
      <GlassPanel className="flex items-center justify-around gap-6 p-5">
        <StatRing value={stats.winRate} max={100} suffix="%" label="Win rate" tone="green" size={104} />
        <div className="flex flex-col items-center">
          <StatRing value={stats.accuracy ?? 0} max={100} suffix="%" label="Accuracy" size={104}>
            {stats.accuracy === null ? '—' : undefined}
          </StatRing>
          <p className="mt-1 text-[11px] text-slate-400">
            {stats.acceptedSubmissions}/{stats.totalSubmissions} submits accepted
          </p>
        </div>
      </GlassPanel>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card label="Battles played" value={stats.battlesPlayed} icon={Swords} />
        <Card label="Wins" value={stats.wins} hint="#1 against others" icon={Trophy} />
        <Card label="Favourite language" value={LANGUAGE_LABELS[stats.favouriteLanguage] ?? '—'} icon={Code2} />
        <Card label="Best rating" value={stats.bestRating} icon={Crown} />
      </div>
    </div>
  )
}
