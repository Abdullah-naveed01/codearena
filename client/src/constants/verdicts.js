// Verdict codes sent by the judge, with a label and colour for each
export const VERDICTS = {
  accepted: { label: 'Accepted', color: 'text-green-400', badge: 'bg-green-500/15 border-green-500/40' },
  wrong_answer: { label: 'Wrong Answer', color: 'text-red-400', badge: 'bg-red-500/15 border-red-500/40' },
  time_limit_exceeded: {
    label: 'Time Limit Exceeded',
    color: 'text-yellow-400',
    badge: 'bg-yellow-500/15 border-yellow-500/40',
  },
  runtime_error: { label: 'Runtime Error', color: 'text-orange-400', badge: 'bg-orange-500/15 border-orange-500/40' },
  compile_error: { label: 'Compilation Error', color: 'text-purple-400', badge: 'bg-purple-500/15 border-purple-500/40' },
}
