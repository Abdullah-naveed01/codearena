import { Link } from 'react-router-dom'
import { Dumbbell } from 'lucide-react'
import { DIFFICULTIES } from '../../constants/rooms.js'
import GlassPanel from '../hud/GlassPanel.jsx'

const BAR_COLORS = {
  easy: 'bg-hud-green shadow-[0_0_8px_rgb(52_211_153/0.6)]',
  medium: 'bg-hud-amber shadow-[0_0_8px_rgb(251_191_36/0.6)]',
  hard: 'bg-hud-red shadow-[0_0_8px_rgb(248_113_113/0.6)]',
}
const TEXT_COLORS = { easy: 'text-emerald-300', medium: 'text-amber-300', hard: 'text-red-300' }

// Problems solved in Practice Mode, by difficulty, out of the problems in the bank (M10).
// practice: { solved: { easy, medium, hard }, total: { easy, medium, hard }, submissions }
export default function PracticeProgress({ practice, isMe }) {
  const solved = practice.solved.easy + practice.solved.medium + practice.solved.hard
  const total = practice.total.easy + practice.total.medium + practice.total.hard
  return (
    <GlassPanel as="section" className="p-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-semibold tracking-wide text-white">
          <Dumbbell className="h-5 w-5 text-hud-cyan" aria-hidden="true" />
          Practice progress{' '}
          <span className="font-sans text-sm font-normal text-slate-400">
            ({solved}/{total} solved · {practice.submissions} practice submits)
          </span>
        </h2>
        {isMe && (
          <Link to="/practice" className="text-sm text-hud-cyan-soft hover:underline">
            Practise now →
          </Link>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {DIFFICULTIES.map(({ value, label }) => {
          const done = practice.solved[value]
          const all = practice.total[value]
          return (
            <div key={value}>
              <div className="mb-1 flex justify-between text-sm">
                <span className={`font-medium ${TEXT_COLORS[value]}`}>{label}</span>
                <span className="font-display text-slate-200 tabular-nums">
                  {done}/{all}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-hud-cyan/10">
                <div className={`h-full rounded-full ${BAR_COLORS[value]}`} style={{ width: `${all ? (done / all) * 100 : 0}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </GlassPanel>
  )
}
