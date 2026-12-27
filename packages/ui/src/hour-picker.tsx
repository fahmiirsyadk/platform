"use client"

import { Slider, SliderControl, SliderThumb, SliderTrack } from "@ui-sdk/react/slider"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { Loops } from "./busy.tsx"
import { useUiWords } from "./language.tsx"

const parts = ["dawn", "morning", "noon", "evening"] as const

const partOf = (hour: string) => parts[Math.floor(Number(hour.slice(0, 2)) / 6)]
const middle = <T,>(list: ReadonlyArray<T>) => Math.floor(list.length / 2)
const line = { "aria-hidden": true, strokeWidth: 2.5, absoluteStrokeWidth: true } as const

export interface HourPickerProps {
  readonly label: string
  readonly hours: ReadonlyArray<string>
  readonly value: string
  readonly onValueChange: (hour: string) => void
}

export function HourPicker({ label, hours, value, onValueChange }: HourPickerProps) {
  const words = useUiWords()
  const picked = hours.includes(value)
  const at = picked ? hours.indexOf(value) : middle(hours)
  const pick = (index: number) => {
    const hour = hours[index]
    if (hour !== undefined) onValueChange(hour)
  }
  const rows = parts.map((part) => ({ part, row: hours.filter((hour) => partOf(hour) === part) })).filter(({ row }) => row.length > 0)
  return (
    <div className="hours">
      <Slider value={at} min={0} max={hours.length - 1} step={1} thumbAlignment="edge" format={(index) => (picked ? (hours[index] ?? "") : words.slide)} onValueChange={pick}>
        <SliderControl className="hours-control" onPointerUp={() => !picked && pick(at)}>
          <SliderTrack className="hours-track">
            <span className="hours-loops">
              <Loops />
            </span>
            <SliderThumb aria-label={label} className="hours-thumb tnum" data-picked={picked ? "" : undefined}>
              <ChevronLeftIcon {...line} />
              <span aria-hidden="true">{picked ? value : words.slide}</span>
              <ChevronRightIcon {...line} />
            </SliderThumb>
          </SliderTrack>
        </SliderControl>
      </Slider>
      <div className="hours-parts" style={{ gridTemplateColumns: rows.map(({ row }) => `${row.length}fr`).join(" ") }}>
        {rows.map(({ part, row }) => (
          <button key={part} type="button" aria-pressed={picked && partOf(value) === part} onClick={() => pick(hours.indexOf(row[middle(row)] ?? ""))} className="hours-part">
            {words.dayParts[part]}
          </button>
        ))}
      </div>
    </div>
  )
}
