import { LANGUAGE_LABELS } from '../../constants/rooms.js'

function Card({ label, value, hint }) {
  return (
    <div className="rounded-xl bg-slate-800 p-4 shadow-lg">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

// stats: from GET /api/users/:id
export default function StatsCards({ stats }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      <Card label="Battles played" value={stats.battlesPlayed} />
      <Card label="Wins" value={stats.wins} hint="#1 against others" />
      <Card label="Win rate" value={`${stats.winRate}%`} />
      <Card
        label="Accuracy"
        value={stats.accuracy === null ? '—' : `${stats.accuracy}%`}
        hint={`${stats.acceptedSubmissions}/${stats.totalSubmissions} submits accepted`}
      />
      <Card label="Favourite language" value={LANGUAGE_LABELS[stats.favouriteLanguage] ?? '—'} />
      <Card label="Best rating" value={stats.bestRating} />
    </div>
  )
}
