import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatRatingChange } from '../../utils/format.js'

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold text-white">
        {point.rating}
        {point.change !== null && <span className="ml-1 text-slate-400">({formatRatingChange(point.change)})</span>}
      </p>
      <p className="text-slate-400">
        {point.problemTitle ? `${point.problemTitle} · ${new Date(point.date).toLocaleDateString()}` : 'Starting rating'}
      </p>
    </div>
  )
}

// Rating over time: the starting rating, then one point per battle.
// points: ratingHistory from GET /api/users/:id
export default function RatingChart({ points }) {
  return (
    <section className="rounded-xl bg-slate-800 p-6 shadow-lg">
      <h2 className="mb-4 text-lg font-semibold text-white">Rating history</h2>
      {points.length < 2 ? (
        <p className="py-10 text-center text-sm text-slate-400">No rated battles yet. The graph appears after the first one.</p>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid stroke="#334155" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} domain={['dataMin - 20', 'dataMax + 20']} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="rating" stroke="#818cf8" strokeWidth={2} dot={{ r: 3, fill: '#818cf8' }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
