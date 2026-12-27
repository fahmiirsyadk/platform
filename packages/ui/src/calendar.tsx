"use client"

import {
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  Calendar as Root,
} from "@ui-sdk/react/calendar"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { useLayoutEffect, useRef, useState } from "react"
import { cn } from "./cn.ts"
import { useUiLanguage, useUiWords } from "./language.tsx"
import { formatMonth, languageTag } from "./money.tsx"

const TWO_MONTHS = 600

const monthAt = (month: string, offset: number) => {
  const [year = 2026, index = 1] = month.split("-").map(Number)
  return new Date(Date.UTC(year, index - 1 + offset, 1))
}

export type DateRangeValue = readonly [string, string]

interface Common {
  readonly min: string
  readonly today: string
  readonly className?: string
}

export type CalendarProps = Common &
  (
    | {
        readonly mode: "range"
        readonly value: DateRangeValue | null
        readonly onValueChange: (value: DateRangeValue | null) => void
        readonly onPending?: (start: string | null) => void
        readonly minDays: number
        readonly maxDays: number
      }
    | { readonly mode: "single"; readonly value: string | null; readonly onValueChange: (value: string | null) => void }
  )

const turn = "key key-white size-11 shrink-0"

const Month = ({ offset }: { readonly offset: number }) => (
  <CalendarGrid offset={offset} className="w-full table-fixed border-separate border-spacing-y-1">
    <CalendarWeekdays>
      {(index) => <CalendarWeekday index={index} className="pb-1 text-center text-caption font-medium text-ink-soft" />}
    </CalendarWeekdays>
    <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} className="day" />}</CalendarWeeks>
  </CalendarGrid>
)

export function Calendar(props: CalendarProps) {
  const { min, today, className } = props
  const language = useUiLanguage()
  const words = useUiWords()
  const box = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(false)
  const chosen = props.mode === "range" ? props.value?.[0] : props.value
  const [month, setMonth] = useState((chosen ?? min).slice(0, 7))
  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const measure = () => setWide(element.clientWidth >= TWO_MONTHS)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const body = (
    <div ref={box}>
      <CalendarHeading className="sr-only" />
      <div className={cn("relative grid gap-x-10", wide && "grid-cols-2")}>
        <CalendarPrevious aria-label={words.previousMonth} className={cn(turn, "absolute top-0 left-0")}>
          <ChevronLeftIcon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
        </CalendarPrevious>
        <CalendarNext aria-label={words.nextMonth} className={cn(turn, "absolute top-0 right-0")}>
          <ChevronRightIcon aria-hidden="true" className="size-5" strokeWidth={2} absoluteStrokeWidth />
        </CalendarNext>
        {(wide ? [0, 1] : [0]).map((offset) => (
          <div key={offset}>
            <p aria-hidden="true" className="control grid h-11 place-items-center text-body">
              {formatMonth(monthAt(month, offset), language)}
            </p>
            <div className="mt-3">
              <Month offset={offset} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
  const shared = { locale: languageTag[language], months: wide ? 2 : 1, fixedWeeks: true, min, today, month, onMonthChange: (next: string) => setMonth(next), className: cn("w-full", className) } as const
  if (props.mode === "single") {
    const { value, onValueChange } = props
    return (
      <Root {...shared} mode="single" value={value} onValueChange={(next) => onValueChange(typeof next === "string" ? next : null)}>
        {body}
      </Root>
    )
  }
  const { value, onValueChange, onPending, minDays, maxDays } = props
  return (
    <Root
      {...shared}
      mode="range"
      minDays={minDays}
      maxDays={maxDays}
      value={value ? [value[0], value[1]] : null}
      onAnchorChange={(anchor) => onPending?.(anchor)}
      onValueChange={(next) => onValueChange(Array.isArray(next) && next[0] && next[1] ? [next[0], next[1]] : null)}
    >
      {body}
    </Root>
  )
}
