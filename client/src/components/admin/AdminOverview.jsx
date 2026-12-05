import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { formatUtcDay } from '../../utils/format.js'
import BattlesPerDayChart from './BattlesPerDayChart.jsx'

function StatCard({ label, value, detail, to }) {
  const body = (
    <>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums text-white">{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-400">{detail}</p>}
    </>
  )
  const className = 'block rounded-xl bg-slate-800 p-5 shadow-lg'
  return to ? (
    <Link to={to} className={`${className} hover:bg-slate-700/60`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}

// Overview tab: system totals and battles per day (GET /api/admin/stats)
export default function AdminOverview() {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [asTable, setAsTable] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get('/admin/stats')
      .then((res) => !cancelled && setStats(res.data))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <p className="rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-red-300">{error}</p>
  if (!stats) return <p className="text-slate-400">Loading stats...</p>

  const { users, battles, submissions, problems, flags, battlesPerDay } = stats
  const last30 = battlesPerDay.reduce((sum, d) => sum + d.battles, 0)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Users"
          value={users.total}
          detail={`${users.players} players · ${users.hosts} hosts · ${users.admins} admins${users.banned ? ` · ${users.banned} banned` : ''}`}
          to="/admin?tab=users"
        />
        <StatCard label="Battles" value={battles.total} detail={`${battles.ended} ended · ${battles.running} running`} />
        <StatCard label="Submissions" value={submissions.total} detail={`${submissions.battle} in battles · ${submissions.practice} in practice`} />
        <StatCard
          label="Problems"
          value={problems.total}
          detail={`${problems.builtin} built-in · ${problems.ai} AI (${problems.inPool} in pool) · ${problems.featured} featured`}
          to="/admin?tab=problems"
        />
        <StatCard
          label="Open plagiarism flags"
          value={flags.openPlagiarism}
          detail={`${flags.activityEvents} suspicious events logged`}
          to="/admin?tab=reports"
        />
      </div>

      <section className="rounded-xl bg-slate-800 p-6 shadow-lg">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">Battles per day</h2>
            <p className="text-xs text-slate-500">Last 30 days (UTC) · {last30} battles started</p>
          </div>
          <button onClick={() => setAsTable((v) => !v)} className="text-sm text-indigo-400 hover:underline">
            {asTable ? 'Show chart' : 'Show as table'}
          </button>
        </div>
        {asTable ? (
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-1">Day</th>
                  <th className="py-1 text-right">Battles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {[...battlesPerDay].reverse().map((d) => (
                  <tr key={d.date}>
                    <td className="py-1 text-slate-300">{formatUtcDay(d.date)}</td>
                    <td className="py-1 text-right tabular-nums text-white">{d.battles}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <BattlesPerDayChart data={battlesPerDay} />
        )}
      </section>
    </div>
  )
}
