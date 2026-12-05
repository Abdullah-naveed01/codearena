// A player's status during a battle (sent by the server in the leaderboard)
export const PLAYER_STATUS = {
  coding: { label: 'Coding', className: 'text-slate-200 bg-slate-500/20 border border-slate-500/30' },
  judging: { label: 'Judging...', className: 'text-sky-300 bg-sky-500/15 border border-sky-400/30 animate-pulse' },
  submitted: { label: 'Submitted', className: 'text-amber-300 bg-amber-500/15 border border-amber-400/30' },
  out_of_attempts: { label: 'Out of attempts', className: 'text-orange-300 bg-orange-500/15 border border-orange-400/30' },
  accepted: { label: 'Accepted', className: 'text-emerald-300 bg-emerald-500/15 border border-emerald-400/30' },
}
