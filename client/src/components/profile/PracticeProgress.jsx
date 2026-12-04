import { Link } from 'react-router-dom'
import { DIFFICULTIES } from '../../constants/rooms.js'

const BAR_COLORS = { easy: 'bg-green-400', medium: 'bg-yellow-400', hard: 'bg-red-400' }
const TEXT_COLORS = { easy: 'text-green-400', medium: 'text-yellow-400', hard: 'text-red-400' }

// Problems solved in Practice Mode, by difficulty, out of the problems in the bank (M10).
// practice: { solved: { easy, medium, hard }, total: { easy, medium, hard }, submissions }
export default function PracticeProgress({ practice, isMe }) {
  const solved = practice.solved.easy + practice.solved.medium + practice.solved.hard
  const total = practice.total.easy + practice.total.medium + practice.total.hard
  return (
    <section className="rounded-xl bg-slate-800 p-6 shadow-lg">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">
          Practice progress{' '}
          <span className="text-sm font-normal text-slate-400">
            ({solved}/{total} solved · {practice.submissions} practice submits)
          </span>
        </h2>
        {isMe && (
          <Link to="/practice" className="text-sm text-indigo-400 hover:underline">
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
                <span className="text-slate-300 tabular-nums">
                  {done}/{all}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-700">
                <div className={`h-full ${BAR_COLORS[value]}`} style={{ width: `${all ? (done / all) * 100 : 0}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
