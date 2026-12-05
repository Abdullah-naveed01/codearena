import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { formatUtcDay } from '../../utils/format.js'
import BattlesPerDayChart from './BattlesPerDayChart.jsx'
import { BookOpen, CalendarDays, Code2, ShieldAlert, Swords, Users } from 'lucide-react'
import Alert from '../hud/Alert.jsx'
import AnimatedNumber from '../hud/AnimatedNumber.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'
import Skeleton from '../hud/Skeleton.jsx'

function StatCard({ label, value, detail, to, icon: Icon, tone = 'cyan' }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="hud-label">{label}</p>
        {Icon && <Icon className={`h-4 w-4 ${tone === 'red' ? 'text-hud-red' : 'text-hud-cyan/70'}`} aria-hidden="true" />}
      </div>
      <p className={`mt-2 font-display text-3xl font-bold ${tone === 'red' ? 'text-red-300' : 'text-white'}`}>
        <AnimatedNumber value={value} />
      </p>
      {detail && <p className="mt-1 text-xs text-slate-400">{detail}</p>}
    </>
  )
  const className = 'hud-glass block rounded-xl p-5 transition-shadow'
  return to ? (
    <Link to={to} className={`${className} hover:border-hud-cyan/40 hover:shadow-glow-sm`}>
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

  if (error) return <Alert tone="danger">{error}</Alert>
  if (!stats)
    return (
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading stats...</span>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    )

  const { users, battles, submissions, problems, flags, battlesPerDay } = stats
  const last30 = battlesPerDay.reduce((sum, d) => sum + d.battles, 0)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Users"
          icon={Users}
          value={users.total}
          detail={`${users.players} players · ${users.hosts} hosts · ${users.admins} admins${users.banned ? ` · ${users.banned} banned` : ''}`}
          to="/admin?tab=users"
        />
        <StatCard label="Battles" icon={Swords} value={battles.total} detail={`${battles.ended} ended · ${battles.running} running`} />
        <StatCard label="Submissions" icon={Code2} value={submissions.total} detail={`${submissions.battle} in battles · ${submissions.practice} in practice`} />
        <StatCard
          label="Problems"
          icon={BookOpen}
          value={problems.total}
          detail={`${problems.builtin} built-in · ${problems.ai} AI (${problems.inPool} in pool) · ${problems.featured} featured`}
          to="/admin?tab=problems"
        />
        <StatCard
          label="Open plagiarism flags"
          icon={ShieldAlert}
          tone={flags.openPlagiarism > 0 ? 'red' : 'cyan'}
          value={flags.openPlagiarism}
          detail={`${flags.activityEvents} suspicious events logged`}
          to="/admin?tab=reports"
        />
      </div>

      <GlassPanel as="section" className="rounded-xl p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-white">
              <CalendarDays className="h-4 w-4 text-hud-cyan" aria-hidden="true" />
              Battles per day
            </h2>
            <p className="mt-1 text-xs text-slate-400">Last 30 days (UTC) · {last30} battles started</p>
          </div>
          <button onClick={() => setAsTable((v) => !v)} className="rounded-md border border-hud-cyan/30 px-3 py-1 text-sm text-hud-cyan-soft transition-shadow hover:bg-hud-cyan/10 hover:shadow-glow-sm">
            {asTable ? 'Show chart' : 'Show as table'}
          </button>
        </div>
        {asTable ? (
          <div className="max-h-64 overflow-y-auto">
            <table className="hud-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th className="!text-right">Battles</th>
                </tr>
              </thead>
              <tbody>
                {[...battlesPerDay].reverse().map((d) => (
                  <tr key={d.date}>
                    <td className="!py-1.5 text-slate-300">{formatUtcDay(d.date)}</td>
                    <td className="!py-1.5 text-right font-medium tabular-nums text-white">{d.battles}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <BattlesPerDayChart data={battlesPerDay} />
        )}
      </GlassPanel>
    </div>
  )
}
