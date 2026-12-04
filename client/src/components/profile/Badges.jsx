// Icons for the badges the server knows about (server/src/services/profile/profileStats.js)
const ICONS = {
  first_win: '🏆',
  battles_5: '⚔️',
  battles_10: '🛡️',
  first_try: '🎯',
  speed_demon: '⚡',
  rating_1300: '📈',
  polyglot: '🌐',
}

// Earned badges in colour; locked ones in grey, with how to earn them
export default function Badges({ badges }) {
  const earned = badges.filter((b) => b.earned).length
  return (
    <section className="rounded-xl bg-slate-800 p-6 shadow-lg">
      <h2 className="mb-4 text-lg font-semibold text-white">
        Badges <span className="text-sm font-normal text-slate-400">({earned}/{badges.length})</span>
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {badges.map((b) => (
          <li
            key={b.id}
            title={b.howToEarn}
            className={`rounded-lg border p-3 ${
              b.earned ? 'border-amber-400/50 bg-amber-400/10' : 'border-slate-700 bg-slate-900/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`text-2xl ${b.earned ? '' : 'grayscale opacity-40'}`}>{ICONS[b.id] ?? '🏅'}</span>
              <span className={`font-medium ${b.earned ? 'text-amber-200' : 'text-slate-400'}`}>{b.name}</span>
            </div>
            <p className={`mt-1 text-xs ${b.earned ? 'text-slate-300' : 'text-slate-500'}`}>
              {b.earned ? 'Earned' : `🔒 ${b.howToEarn}`}
              {!b.earned && b.progress && <span className="text-slate-400"> ({b.progress})</span>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
