// A player's status during a battle (sent by the server in the leaderboard)
export const PLAYER_STATUS = {
  coding: { label: 'Coding', className: 'text-slate-300 bg-slate-600/40' },
  judging: { label: 'Judging...', className: 'text-sky-300 bg-sky-500/15 animate-pulse' },
  submitted: { label: 'Submitted', className: 'text-yellow-300 bg-yellow-500/15' },
  out_of_attempts: { label: 'Out of attempts', className: 'text-orange-300 bg-orange-500/15' },
  accepted: { label: 'Accepted', className: 'text-green-300 bg-green-500/15' },
}
