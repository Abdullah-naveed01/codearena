import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, BarChart3, CheckCircle2, DoorOpen, Flame, Swords, Target, TrendingUp, Users } from 'lucide-react'
import api, { parseApiError } from '../../api/client.js'
import { ScoreAccuracyChart, ScoreTrendChart, VerdictChart } from '../../components/analytics/AnalyticsCharts.jsx'
import Alert from '../../components/hud/Alert.jsx'
import AnimatedNumber from '../../components/hud/AnimatedNumber.jsx'
import { DifficultyBadge } from '../../components/hud/Badges.jsx'
import EmptyState from '../../components/hud/EmptyState.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import PageHeader from '../../components/hud/PageHeader.jsx'
import { PageSkeleton } from '../../components/hud/Skeleton.jsx'

const formatPercent = (v) => (v === null || v === undefined ? '—' : `${v}%`)
const percentFormat = (n) => `${Math.round(n)}%`

// KPI tile: the number counts up (AnimatedNumber); percent tiles keep the same "53%" / "—" text as before
function Tile({ label, value, hint, icon: Icon, percent = false }) {
  return (
    <GlassPanel brackets={false} className="rounded-xl p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="hud-label">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-hud-cyan/70" aria-hidden="true" />}
      </div>
      <p className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
        <AnimatedNumber value={value ?? '—'} format={percent ? percentFormat : undefined} />
      </p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </GlassPanel>
  )
}

function Card({ title, subtitle, icon: Icon, children }) {
  return (
    <GlassPanel as="section" className="rounded-xl p-4 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold tracking-wide text-white sm:text-lg">
        {Icon && <Icon className="h-4 w-4 text-hud-cyan" aria-hidden="true" />}
        {title}
      </h2>
      {subtitle && <p className="mb-4 mt-1 text-sm text-slate-400">{subtitle}</p>}
      {children}
    </GlassPanel>
  )
}

// The numbers behind a chart, as a table (also readable without the colours)
function GroupTable({ rows, nameKey, nameLabel }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="hud-table">
        <thead>
          <tr>
            <th>{nameLabel}</th>
            <th className="!text-right">Battles</th>
            <th className="!text-right">Results</th>
            <th className="!text-right">Average score</th>
            <th className="!text-right">Solved</th>
            <th className="!text-right">Accuracy</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[nameKey]}>
              <td className="capitalize text-white">
                {nameKey === 'difficulty' ? <DifficultyBadge difficulty={r[nameKey]} /> : r[nameKey]}
              </td>
              <td className="text-right tabular-nums text-slate-300">{r.battles}</td>
              <td className="text-right tabular-nums text-slate-300">{r.participations}</td>
              <td className="text-right font-medium tabular-nums text-white">{formatPercent(r.averageScore)}</td>
              <td className="text-right tabular-nums text-slate-300">{formatPercent(r.solveRate)}</td>
              <td className="whitespace-nowrap text-right tabular-nums text-slate-300">
                {formatPercent(r.accuracy)} <span className="text-xs text-slate-500">({r.submissions} submits)</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/*
  /analytics (hosts, M11): how the host's players did across every finished battle they hosted.
  Average score = tests passed / total tests (best submission, per player and battle).
  Accuracy = accepted Submit attempts / all Submit attempts. Solved = best submission Accepted.
  Lazy-loaded: it brings in the chart library.
*/
export default function ClassAnalytics() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    api
      .get('/battles/analytics')
      .then((res) => !cancelled && setData(res.data))
      .catch((err) => !cancelled && setError(parseApiError(err).message))
    return () => {
      cancelled = true
    }
  }, [])

  if (error)
    return (
      <div className="mx-auto mt-20 max-w-md px-4">
        <Alert tone="danger">{error}</Alert>
      </div>
    )
  if (!data) return <PageSkeleton label="Loading analytics" className="mx-auto max-w-6xl px-4 py-10" />

  const { overview } = data
  const header = (
    <PageHeader
      icon={BarChart3}
      eyebrow="Host console"
      title="Class analytics"
      subtitle="How your players did in every finished battle you hosted."
      className=""
      actions={
        <GlowButton to="/my-rooms" variant="secondary" size="sm" icon={DoorOpen}>
          My Rooms
        </GlowButton>
      }
    />
  )

  if (overview.participations === 0) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-10">
        {header}
        <GlassPanel className="rounded-xl p-8">
          <EmptyState icon={BarChart3} title="No finished battles yet." text="Analytics appear here once a battle you hosted has ended." />
        </GlassPanel>
      </div>
    )
  }

  const difficulties = data.byDifficulty.filter((d) => d.participations > 0)
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-10">
      {header}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        <Tile label="Battles" value={overview.battles} icon={Swords} />
        <Tile label="Players" value={overview.players} icon={Users} hint={`${overview.participations} results in total`} />
        <Tile label="Average score" value={overview.averageScore} percent icon={Target} hint="tests passed, best submit" />
        <Tile label="Solved" value={overview.solveRate} percent icon={CheckCircle2} hint="results that were Accepted" />
        <Tile label="Accuracy" value={overview.accuracy} percent icon={Activity} hint={`of ${overview.submissions} submits accepted`} />
      </div>

      <Card title="Where players struggle most" icon={Flame} subtitle="Topics with the lowest average score (topics everyone solved are left out).">
        {data.struggles.length === 0 ? (
          <EmptyState icon={CheckCircle2} text="No weak topics: every player solved every problem." className="py-6" />
        ) : (
          <ol className="grid gap-4 md:grid-cols-3">
            {data.struggles.map((t, i) => (
              <li key={t.topic} className="relative overflow-hidden rounded-lg border border-hud-amber/25 bg-hud-950/60 p-4">
                <p className="hud-label !text-amber-300">#{i + 1} weakest</p>
                <p className="mt-1 text-lg font-semibold text-white">{t.topic}</p>
                <p className="mt-2 text-sm text-slate-300">
                  Average score <span className="font-display font-semibold text-white">{formatPercent(t.averageScore)}</span>
                </p>
                {/* Visual only: the same average score as a bar */}
                <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-hud-cyan/10">
                  <div className="h-full rounded-full bg-hud-amber shadow-[0_0_8px_rgb(251_191_36/0.5)]" style={{ width: `${t.averageScore ?? 0}%` }} />
                </div>
                <p className="mt-2 text-sm text-slate-400">
                  {formatPercent(t.solveRate)} solved · {formatPercent(t.accuracy)} accuracy · {t.participations} results
                </p>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="By topic" icon={BarChart3} subtitle="Average score and Submit accuracy for each topic.">
        <ScoreAccuracyChart data={data.byTopic} categoryKey="topic" />
        <GroupTable rows={data.byTopic} nameKey="topic" nameLabel="Topic" />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="By difficulty" icon={Target} subtitle="Average score and Submit accuracy for each difficulty.">
          <ScoreAccuracyChart data={difficulties} categoryKey="difficulty" />
          <GroupTable rows={difficulties} nameKey="difficulty" nameLabel="Difficulty" />
        </Card>
        <Card title="How submissions ended" icon={CheckCircle2} subtitle="Every Submit attempt, including auto-submits when time ran out.">
          {Object.keys(data.verdicts).length === 0 ? (
            <EmptyState text="No submissions yet." className="py-6" />
          ) : (
            <VerdictChart verdicts={data.verdicts} />
          )}
        </Card>
      </div>

      <Card title="Average score per battle" icon={TrendingUp} subtitle="Oldest battle first. Hover a point for the problem and date.">
        <ScoreTrendChart data={data.overTime} />
      </Card>

      <Card title="Players" icon={Users} subtitle="Each player's results across your battles, best average score first.">
        <div className="overflow-x-auto">
          <table className="hud-table">
            <thead>
              <tr>
                <th>Player</th>
                <th className="!text-right">Battles</th>
                <th className="!text-right">Average score</th>
                <th className="!text-right">Solved</th>
                <th className="!text-right">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {data.players.map((p) => (
                <tr key={p.userId}>
                  <td>
                    <Link to={`/profile/${p.userId}`} className="font-medium text-white hover:text-hud-cyan-soft hover:underline">
                      {p.name}
                    </Link>
                  </td>
                  <td className="text-right tabular-nums text-slate-300">{p.battles}</td>
                  <td className="text-right font-medium tabular-nums text-white">{formatPercent(p.averageScore)}</td>
                  <td className="whitespace-nowrap text-right tabular-nums text-slate-300">
                    {p.solved} of {p.participations}
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums text-slate-300">
                    {formatPercent(p.accuracy)} <span className="text-xs text-slate-500">({p.submissions} submits)</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
