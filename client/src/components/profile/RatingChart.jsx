import { TrendingUp } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatRatingChange } from '../../utils/format.js'
import EmptyState from '../hud/EmptyState.jsx'
import GlassPanel from '../hud/GlassPanel.jsx'

const CYAN = '#22d3ee'

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="rounded-lg border border-hud-cyan/30 bg-hud-950/95 px-3 py-2 text-sm shadow-glow-sm backdrop-blur">
      <p className="font-display font-semibold text-white">
        {point.rating}
        {point.change !== null && <span className="ml-1 font-sans text-slate-400">({formatRatingChange(point.change)})</span>}
      </p>
      <p className="text-slate-400">{point.problemTitle ? `${point.problemTitle} · ${new Date(point.date).toLocaleDateString()}` : 'Starting rating'}</p>
    </div>
  )
}

// Rating over time: the starting rating, then one point per battle.
// points: ratingHistory from GET /api/users/:id. Cyan line with a soft glow (SVG filter).
export default function RatingChart({ points }) {
  return (
    <GlassPanel as="section" className="p-6">
      <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-semibold tracking-wide text-white">
        <TrendingUp className="h-5 w-5 text-hud-cyan" aria-hidden="true" />
        Rating history
      </h2>
      {points.length < 2 ? (
        <EmptyState icon={TrendingUp} text="No rated battles yet. The graph appears after the first one." className="py-8" />
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={points} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <defs>
                <filter id="rating-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <CartesianGrid stroke="rgba(34,211,238,0.08)" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={{ stroke: 'rgba(34,211,238,0.2)' }} />
              <YAxis stroke="#94a3b8" fontSize={12} domain={['dataMin - 20', 'dataMax + 20']} allowDecimals={false} tickLine={false} axisLine={{ stroke: 'rgba(34,211,238,0.2)' }} />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(34,211,238,0.35)' }} />
              <Line
                type="monotone"
                dataKey="rating"
                stroke={CYAN}
                strokeWidth={2.5}
                filter="url(#rating-glow)"
                dot={{ r: 3, fill: '#050b18', stroke: CYAN, strokeWidth: 2 }}
                activeDot={{ r: 6, fill: CYAN, stroke: '#050b18' }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </GlassPanel>
  )
}
