import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartCard, ChartTooltip, Legend } from '@/components/ChartCard'
import { CHART } from '@/lib/chartTokens'

const AXIS = { fontSize: 12, fill: CHART.axis }

export default function WeeklyChart({ weeks }: { weeks: { week: string; Reported: number; Resolved: number }[] }) {
  return (
        <ChartCard title="Reports per week" description="Reported against resolved, last five weeks"
      legend={<Legend items={[{ label: 'Reported', color: CHART.reported }, { label: 'Resolved', color: CHART.resolved }]} />}
      table={{ head: ['Week of', 'Reported', 'Resolved'], rows: weeks.map((w) => [w.week, w.Reported, w.Resolved]) }}>
      <div className="h-64">
        <ResponsiveContainer>
          <BarChart data={weeks} barGap={2} barSize={16} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="week" tick={AXIS} tickLine={false} axisLine={{ stroke: CHART.grid }} />
            <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgb(22 35 31 / 0.05)' }} />
            <Bar dataKey="Reported" isAnimationActive={false} fill={CHART.reported} radius={[4, 4, 0, 0]} />
            <Bar dataKey="Resolved" isAnimationActive={false} fill={CHART.resolved} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}
