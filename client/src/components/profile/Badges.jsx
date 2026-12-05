import { Award, Lock } from 'lucide-react'
import GlassPanel from '../hud/GlassPanel.jsx'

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

// Earned badges in colour with a glow; locked ones dimmed, with how to earn them
export default function Badges({ badges }) {
  const earned = badges.filter((b) => b.earned).length
  return (
    <GlassPanel as="section" className="p-6">
      <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-white">
        <Award className="h-5 w-5 text-hud-amber" aria-hidden="true" />
        Badges{' '}
        <span className="font-sans text-sm font-normal text-slate-400">
          ({earned}/{badges.length})
        </span>
      </h2>
      <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        {badges.map((b) => (
          <li
            key={b.id}
            title={b.howToEarn}
            className={`rounded-lg border p-3 transition-shadow ${
              b.earned ? 'border-hud-amber/50 bg-hud-amber/10 shadow-[0_0_16px_rgb(251_191_36/0.15)] hover:shadow-[0_0_22px_rgb(251_191_36/0.3)]' : 'border-hud-cyan/10 bg-hud-950/50'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className={`text-2xl ${b.earned ? 'drop-shadow-[0_0_8px_rgb(251_191_36/0.6)]' : 'opacity-40 grayscale'}`}>{ICONS[b.id] ?? '🏅'}</span>
              <span className={`font-medium ${b.earned ? 'text-amber-200' : 'text-slate-400'}`}>{b.name}</span>
            </div>
            <p className={`mt-1 text-xs ${b.earned ? 'text-slate-300' : 'text-slate-400'}`}>
              {b.earned ? (
                'Earned'
              ) : (
                <>
                  <Lock className="mr-1 inline h-3 w-3 align-[-1px]" aria-label="Locked:" />
                  {b.howToEarn}
                </>
              )}
              {!b.earned && b.progress && <span className="text-slate-400"> ({b.progress})</span>}
            </p>
          </li>
        ))}
      </ul>
    </GlassPanel>
  )
}
