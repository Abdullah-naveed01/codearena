/*
  A rank with a glowing medal for the top 3 (gold, silver, bronze) and a plain "#n" after that.
  Used by the results table and the global leaderboard. size: 'sm' | 'md' | 'lg'
*/
const MEDALS = {
  1: { ring: 'border-amber-300 bg-amber-300/15 text-amber-200 shadow-[0_0_14px_rgb(252_211_77/0.55)]', label: 'Gold medal' },
  2: { ring: 'border-slate-200 bg-slate-200/10 text-slate-100 shadow-[0_0_12px_rgb(226_232_240/0.4)]', label: 'Silver medal' },
  3: { ring: 'border-orange-300 bg-orange-300/10 text-orange-200 shadow-[0_0_12px_rgb(253_186_116/0.45)]', label: 'Bronze medal' },
}
const SIZES = { sm: 'h-7 w-7 text-xs', md: 'h-9 w-9 text-sm', lg: 'h-14 w-14 text-xl' }

export default function RankMedal({ rank, size = 'md' }) {
  const medal = MEDALS[rank]
  if (rank === null || rank === undefined) return <span className="text-slate-500">—</span>
  if (!medal) return <span className="font-display font-semibold text-slate-300">#{rank}</span>
  return (
    <span title={medal.label} className={`inline-flex items-center justify-center rounded-full border-2 font-display font-bold ${medal.ring} ${SIZES[size]}`}>
      <span className="sr-only">{medal.label}, rank </span>
      {rank}
    </span>
  )
}
