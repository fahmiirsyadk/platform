"use client"

import type { ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip } from "./vendor/ui/chart.tsx"

export interface PairBar {
  readonly date: string
  readonly first: number
  readonly second: number
}

export interface PairBarsProps {
  readonly label: string
  readonly bars: ReadonlyArray<PairBar>
  readonly names: readonly [first: string, second: string]
  readonly unit: string
}

const day = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })
const longDay = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
const count = new Intl.NumberFormat("id-ID")
const at = (date: string) => new Date(`${date}T00:00:00Z`)

const countLabel = (value: unknown) => (typeof value === "number" && value !== 0 ? count.format(value) : "")

interface TipProps {
  readonly active?: boolean
  readonly payload?: ReadonlyArray<{ readonly payload?: PairBar }>
  readonly names: PairBarsProps["names"]
  readonly unit: string
}

function Tip({ active, payload, names, unit }: TipProps) {
  const bar = payload?.[0]?.payload
  if (!active || !bar) return null
  return (
    <div className="grid min-w-44 gap-1.5 rounded-lg bg-white p-3 text-caption shadow-md">
      <span className="text-ink-soft">{longDay.format(at(bar.date))}</span>
      <span className="tnum">{`${names[0]}: ${count.format(bar.first)} ${unit}`}</span>
      <span className="tnum">{`${names[1]}: ${count.format(bar.second)} ${unit}`}</span>
    </div>
  )
}

export function PairBars({ label, bars, names, unit }: PairBarsProps) {
  const empty = bars.every((bar) => bar.first === 0 && bar.second === 0)
  return (
    <figure aria-label={label} className="min-w-0">
      <div aria-hidden>
        {empty ? (
          <p className="grid h-64 place-items-center text-center text-small text-ink-soft">Tidak ada yang keluar atau kembali minggu ini.</p>
        ) : (
          <>
            <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-soft">
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 shrink-0 rounded-[2px] bg-chart-first" />
                {names[0]}
              </li>
              <li className="flex items-center gap-1.5">
                <span className="size-2.5 shrink-0 rounded-[2px] bg-chart-second" />
                {names[1]}
              </li>
            </ul>
            <ChartContainer config={{ first: { label: names[0] }, second: { label: names[1] } }} className="aspect-auto h-64 w-full">
              <BarChart data={[...bars]} margin={{ top: 24, right: 4, bottom: 0, left: 0 }} barGap={2} accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis dataKey="date" tickFormatter={(date: string) => day.format(at(date))} tickLine={false} axisLine={false} tickMargin={8} minTickGap={28} />
                <YAxis hide allowDecimals={false} domain={[0, "auto"]} />
                <ChartTooltip offset={20} cursor={{ fill: "var(--color-fog)" }} content={<Tip names={names} unit={unit} />} isAnimationActive={false} />
                <Bar dataKey="first" fill="var(--color-chart-first)" barSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  <LabelList position="top" formatter={(value: ReactNode) => countLabel(value)} fill="var(--color-ink)" className="text-caption" />
                </Bar>
                <Bar dataKey="second" fill="var(--color-chart-second)" barSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  <LabelList position="top" formatter={(value: ReactNode) => countLabel(value)} fill="var(--color-ink)" className="text-caption" />
                </Bar>
              </BarChart>
            </ChartContainer>
          </>
        )}
      </div>
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th scope="col">Tanggal</th>
              <th scope="col">{names[0]}</th>
              <th scope="col">{names[1]}</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.date}>
                <th scope="row">{longDay.format(at(bar.date))}</th>
                <td>{count.format(bar.first)}</td>
                <td>{count.format(bar.second)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
