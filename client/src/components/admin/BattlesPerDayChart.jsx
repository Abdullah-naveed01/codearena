import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatUtcDay } from '../../utils/format.js'

/*
  Battles started per day, last 30 days (admin overview, M12).
  One series, so no legend: the card title names it. Same blue as the class analytics charts
  (validated against the navy HUD card). Rounded bar tops, recessive grid, no animation.
  data: [{ date: 'YYYY-MM-DD', battles }] (UTC days)
*/
const BAR = '#338ced'
const GRID = 'rgba(34, 211, 238, 0.1)' // faint HUD cyan grid
const AXIS = '#94a3b8' // slate-400

const longDate = (date) => formatUtcDay(date, { weekday: 'short', month: 'short', day: 'numeric' })

function DayTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const { date, battles } = payload[0].payload
  return (
    <div className="rounded-lg border border-hud-cyan/30 bg-hud-950/95 px-3 py-2 shadow-glow-sm backdrop-blur text-sm shadow-lg">
      <p className="font-semibold text-white">{longDate(date)}</p>
      <p className="text-slate-300">
        <span className="font-medium text-white">{battles}</span> {battles === 1 ? 'battle' : 'battles'} started
      </p>
    </div>
  )
}

export default function BattlesPerDayChart({ data }) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, bottom: 5, left: -20 }} barCategoryGap="20%">
          <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" stroke={AXIS} fontSize={12} tickFormatter={(d) => formatUtcDay(d)} interval={4} tickLine={false} />
          <YAxis stroke={AXIS} fontSize={12} allowDecimals={false} tickLine={false} />
          <Tooltip content={<DayTooltip />} cursor={{ fill: 'rgba(34, 211, 238, 0.06)' }} />
          <Bar dataKey="battles" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
