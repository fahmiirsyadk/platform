"use client"

import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip } from "./vendor/ui/chart.tsx"

export interface DailyBar {
  readonly date: string
  readonly value: number
  readonly parts: ReadonlyArray<{ readonly label: string; readonly value: string }>
}

const day = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })
const longDay = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
const at = (date: string) => new Date(`${date}T00:00:00Z`)

interface TipProps {
  readonly active?: boolean
  readonly payload?: ReadonlyArray<{ readonly payload?: DailyBar }>
  readonly format: (value: number) => string
}

function Tip({ active, payload, format }: TipProps) {
  const bar = payload?.[0]?.payload
  if (!active || !bar) return null
  return (
    <div className="grid min-w-44 gap-1.5 rounded-lg bg-white p-3 text-caption shadow-md">
      <span className="text-ink-soft">{longDay.format(at(bar.date))}</span>
      <span className="tnum text-body font-semibold">{format(bar.value)}</span>
      <dl className="grid gap-0.5">
        {bar.parts.map((part) => (
          <div key={part.label} className="flex justify-between gap-6">
            <dt className="text-ink-soft">{part.label}</dt>
            <dd className="tnum">{part.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export interface DailyBarsProps {
  readonly label: string
  readonly bars: ReadonlyArray<DailyBar>
  readonly format: (value: number) => string
  readonly short: (value: number) => string
}

export function DailyBars({ label, bars, format, short }: DailyBarsProps) {
  return (
    <figure aria-label={label} className="min-w-0">
      <div aria-hidden>
        <ChartContainer config={{ value: { label, color: "var(--color-chart-1)" } }} className="aspect-auto h-64 w-full">
          <BarChart data={[...bars]} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="date" tickFormatter={(date: string) => day.format(at(date))} tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
            <YAxis tickFormatter={short} tickLine={false} axisLine={false} width={76} tickCount={5} />
            <ReferenceLine y={0} stroke="var(--color-field)" />
            <ChartTooltip offset={20} cursor={{ fill: "var(--color-fog)" }} content={<Tip format={format} />} isAnimationActive={false} />
            <Bar dataKey="value" fill="var(--color-value)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} activeBar={{ fill: "var(--color-brand-deep)" }} />
          </BarChart>
        </ChartContainer>
      </div>
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.date}>
                <th scope="row">{longDay.format(at(bar.date))}</th>
                <td>{format(bar.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
