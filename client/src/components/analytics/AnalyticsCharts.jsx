import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { VERDICTS } from '../../constants/verdicts.js'

/*
  Charts for the class analytics page (M11), built with Recharts.
  Colours: series 1 (average score) is blue and series 2 (accuracy) is orange, always in that order.
  Both were checked for colour-blind separation and contrast on the navy HUD card background.
  Text always uses the normal text colours; only the marks carry the series colour.
  No animation: the numbers are shown as they are, straight away.
*/
const SERIES = {
  averageScore: { label: 'Average score', color: '#338ced' },
  accuracy: { label: 'Accuracy', color: '#e76624' },
}
const SERIES_ORDER = ['averageScore', 'accuracy']
const GRID = 'rgba(34, 211, 238, 0.1)' // faint HUD cyan grid
const AXIS = '#94a3b8' // slate-400 (readable on navy)
const formatPercent = (v) => (v === null || v === undefined ? '—' : `${v}%`)

function Swatch({ color }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
}

// Hover box for the score/accuracy bars: the group's name, then both values
function PercentTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-lg border border-hud-cyan/30 bg-hud-950/95 px-3 py-2 shadow-glow-sm backdrop-blur text-sm shadow-lg">
      <p className="mb-1 font-semibold capitalize text-white">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-slate-300">
          <Swatch color={p.color} />
          {SERIES[p.dataKey].label}: <span className="font-medium text-white">{formatPercent(p.value)}</span>
        </p>
      ))}
      <p className="mt-1 text-xs text-slate-400">
        {row.participations} results · {row.submissions} submits · {formatPercent(row.solveRate)} solved
      </p>
    </div>
  )
}

const legendText = (value) => <span className="text-sm text-slate-300">{value}</span>

/*
  Average score and accuracy side by side for each group (topic or difficulty). One y-axis: both are %.
  data: [{ [categoryKey], averageScore, accuracy, participations, submissions, solveRate }]
*/
export function ScoreAccuracyChart({ data, categoryKey }) {
  const crowded = data.length > 5 // long topic names: tilt the labels so they do not overlap
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, bottom: crowded ? 30 : 5, left: -10 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey={categoryKey}
            stroke={AXIS}
            fontSize={12}
            interval={0}
            tickFormatter={(v) => (categoryKey === 'difficulty' ? v[0].toUpperCase() + v.slice(1) : v)}
            angle={crowded ? -25 : 0}
            textAnchor={crowded ? 'end' : 'middle'}
          />
          <YAxis stroke={AXIS} fontSize={12} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" />
          <Tooltip content={<PercentTooltip />} cursor={{ fill: 'rgba(34, 211, 238, 0.06)' }} />
          {/* Same order as the bars (Recharts would sort the legend alphabetically) */}
          <Legend verticalAlign="top" height={30} formatter={legendText} itemSorter={(item) => SERIES_ORDER.indexOf(item.dataKey)} />
          {SERIES_ORDER.map((key) => (
            <Bar key={key} dataKey={key} name={SERIES[key].label} fill={SERIES[key].color} radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const b = payload[0].payload
  return (
    <div className="rounded-lg border border-hud-cyan/30 bg-hud-950/95 px-3 py-2 shadow-glow-sm backdrop-blur text-sm shadow-lg">
      <p className="font-semibold text-white">{b.problemTitle}</p>
      <p className="text-xs text-slate-400">
        Room {b.code} · {new Date(b.date).toLocaleDateString()} · {b.players} players
      </p>
      <p className="mt-1 text-slate-300">
        Average score: <span className="font-medium text-white">{formatPercent(b.averageScore)}</span>
      </p>
      <p className="text-slate-300">
        Solved by: <span className="font-medium text-white">{formatPercent(b.solveRate)}</span>
      </p>
    </div>
  )
}

// Average score of each battle, oldest to newest. One series, so the title names it (no legend).
export function ScoreTrendChart({ data }) {
  const points = data.map((b, i) => ({ ...b, label: `#${i + 1}` }))
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 10, right: 20, bottom: 5, left: -10 }}>
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" stroke={AXIS} fontSize={12} />
          <YAxis stroke={AXIS} fontSize={12} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} unit="%" />
          <Tooltip content={<TrendTooltip />} cursor={{ stroke: AXIS, strokeDasharray: '3 3' }} />
          <Line
            type="linear"
            dataKey="averageScore"
            stroke={SERIES.averageScore.color}
            strokeWidth={2}
            dot={{ r: 4, fill: SERIES.averageScore.color, stroke: '#050b18', strokeWidth: 2 }}
            activeDot={{ r: 6, stroke: '#050b18', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// How every Submit ended, most common first. Few bars, so each one shows its count.
export function VerdictChart({ verdicts }) {
  const total = Object.values(verdicts).reduce((a, b) => a + b, 0)
  const data = Object.entries(verdicts)
    .map(([verdict, count]) => ({ verdict: VERDICTS[verdict]?.label ?? verdict, count, share: Math.round((count / total) * 100) }))
    .sort((a, b) => b.count - a.count)
  return (
    <div style={{ height: 48 + data.length * 40 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 5, right: 60, bottom: 5, left: 10 }} barCategoryGap="25%">
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" stroke={AXIS} fontSize={12} allowDecimals={false} />
          <YAxis type="category" dataKey="verdict" stroke={AXIS} fontSize={12} width={140} />
          <Tooltip
            cursor={{ fill: 'rgba(34, 211, 238, 0.06)' }}
            content={({ active, payload }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-hud-cyan/30 bg-hud-950/95 px-3 py-2 shadow-glow-sm backdrop-blur text-sm text-slate-300 shadow-lg">
                  <span className="font-semibold text-white">{payload[0].payload.verdict}</span>: {payload[0].payload.count} submits (
                  {payload[0].payload.share}%)
                </div>
              ) : null
            }
          />
          <Bar dataKey="count" fill={SERIES.averageScore.color} radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}>
            <LabelList dataKey="count" position="right" fill="#cbd5e1" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
