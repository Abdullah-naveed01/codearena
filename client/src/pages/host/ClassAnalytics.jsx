import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { parseApiError } from '../../api/client.js'
import { DIFFICULTY_STYLES } from '../../constants/rooms.js'
import { ScoreAccuracyChart, ScoreTrendChart, VerdictChart } from '../../components/analytics/AnalyticsCharts.jsx'

const formatPercent = (v) => (v === null || v === undefined ? '—' : `${v}%`)

function Tile({ label, value, hint }) {
  return (
    <div className="rounded-xl bg-slate-800 p-4 shadow-lg">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-white">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

function Card({ title, subtitle, children }) {
  return (
    <section className="rounded-xl bg-slate-800 p-6 shadow-lg">
      <h2 className="text-lg font-semibold text-white">{title}</h2>
      {subtitle && <p className="mb-4 text-sm text-slate-400">{subtitle}</p>}
      {children}
    </section>
  )
}

// The numbers behind a chart, as a table (also readable without the colours)
function GroupTable({ rows, nameKey, nameLabel }) {
  return (
    <table className="mt-4 w-full text-sm">
      <thead>
        <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
          <th className="py-2 pr-4">{nameLabel}</th>
          <th className="py-2 pr-4 text-right">Battles</th>
          <th className="py-2 pr-4 text-right">Results</th>
          <th className="py-2 pr-4 text-right">Average score</th>
          <th className="py-2 pr-4 text-right">Solved</th>
          <th className="py-2 text-right">Accuracy</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-700/60">
        {rows.map((r) => (
          <tr key={r[nameKey]}>
            <td className={`py-2 pr-4 capitalize ${DIFFICULTY_STYLES[r[nameKey]] ?? 'text-white'}`}>{r[nameKey]}</td>
            <td className="py-2 pr-4 text-right tabular-nums text-slate-300">{r.battles}</td>
            <td className="py-2 pr-4 text-right tabular-nums text-slate-300">{r.participations}</td>
            <td className="py-2 pr-4 text-right tabular-nums text-white">{formatPercent(r.averageScore)}</td>
            <td className="py-2 pr-4 text-right tabular-nums text-slate-300">{formatPercent(r.solveRate)}</td>
            <td className="py-2 text-right tabular-nums text-slate-300">
              {formatPercent(r.accuracy)} <span className="text-xs text-slate-500">({r.submissions} submits)</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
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

  if (error) return <p className="mx-auto mt-20 max-w-md rounded-md border border-red-500/40 bg-red-500/15 px-4 py-3 text-red-300">{error}</p>
  if (!data) return <p className="mt-20 text-center text-slate-400">Loading analytics...</p>

  const { overview } = data
  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold text-white">Class analytics</h1>
        <p className="text-sm text-slate-400">How your players did in every finished battle you hosted.</p>
      </div>
      <Link to="/my-rooms" className="rounded-md border border-slate-600 px-4 py-2 text-sm text-slate-200 hover:bg-slate-700">
        My Rooms
      </Link>
    </div>
  )

  if (overview.participations === 0) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
        {header}
        <div className="rounded-xl bg-slate-800 p-8 text-center shadow-lg">
          <p className="text-slate-300">No finished battles yet.</p>
          <p className="mt-1 text-sm text-slate-400">Analytics appear here once a battle you hosted has ended.</p>
        </div>
      </div>
    )
  }

  const difficulties = data.byDifficulty.filter((d) => d.participations > 0)
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      {header}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Tile label="Battles" value={overview.battles} />
        <Tile label="Players" value={overview.players} hint={`${overview.participations} results in total`} />
        <Tile label="Average score" value={formatPercent(overview.averageScore)} hint="tests passed, best submit" />
        <Tile label="Solved" value={formatPercent(overview.solveRate)} hint="results that were Accepted" />
        <Tile label="Accuracy" value={formatPercent(overview.accuracy)} hint={`of ${overview.submissions} submits accepted`} />
      </div>

      <Card title="Where players struggle most" subtitle="Topics with the lowest average score (topics everyone solved are left out).">
        {data.struggles.length === 0 ? (
          <p className="text-sm text-slate-400">No weak topics: every player solved every problem.</p>
        ) : (
          <ol className="grid gap-4 md:grid-cols-3">
            {data.struggles.map((t, i) => (
              <li key={t.topic} className="rounded-lg border border-slate-700 bg-slate-900/60 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-500">#{i + 1} weakest</p>
                <p className="text-lg font-semibold text-white">{t.topic}</p>
                <p className="mt-2 text-sm text-slate-300">
                  Average score <span className="font-semibold text-white">{formatPercent(t.averageScore)}</span>
                </p>
                <p className="text-sm text-slate-400">
                  {formatPercent(t.solveRate)} solved · {formatPercent(t.accuracy)} accuracy · {t.participations} results
                </p>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="By topic" subtitle="Average score and Submit accuracy for each topic.">
        <ScoreAccuracyChart data={data.byTopic} categoryKey="topic" />
        <GroupTable rows={data.byTopic} nameKey="topic" nameLabel="Topic" />
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="By difficulty" subtitle="Average score and Submit accuracy for each difficulty.">
          <ScoreAccuracyChart data={difficulties} categoryKey="difficulty" />
          <GroupTable rows={difficulties} nameKey="difficulty" nameLabel="Difficulty" />
        </Card>
        <Card title="How submissions ended" subtitle="Every Submit attempt, including auto-submits when time ran out.">
          {Object.keys(data.verdicts).length === 0 ? (
            <p className="text-sm text-slate-400">No submissions yet.</p>
          ) : (
            <VerdictChart verdicts={data.verdicts} />
          )}
        </Card>
      </div>

      <Card title="Average score per battle" subtitle="Oldest battle first. Hover a point for the problem and date.">
        <ScoreTrendChart data={data.overTime} />
      </Card>

      <Card title="Players" subtitle="Each player's results across your battles, best average score first.">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-4">Player</th>
                <th className="py-2 pr-4 text-right">Battles</th>
                <th className="py-2 pr-4 text-right">Average score</th>
                <th className="py-2 pr-4 text-right">Solved</th>
                <th className="py-2 text-right">Accuracy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {data.players.map((p) => (
                <tr key={p.userId}>
                  <td className="py-2 pr-4">
                    <Link to={`/profile/${p.userId}`} className="text-white hover:text-indigo-300 hover:underline">
                      {p.name}
                    </Link>
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums text-slate-300">{p.battles}</td>
                  <td className="py-2 pr-4 text-right tabular-nums text-white">{formatPercent(p.averageScore)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums text-slate-300">
                    {p.solved} of {p.participations}
                  </td>
                  <td className="py-2 text-right tabular-nums text-slate-300">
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
