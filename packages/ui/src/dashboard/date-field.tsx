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
  DatePicker,
  DatePickerContent,
  DatePickerTrigger,
} from "@ui-sdk/react/date-picker"
import { cn } from "cn"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { useId } from "react"
import { formatDate } from "../money.tsx"
import { Button } from "./button.tsx"
import { Shell, type Shared, wiring } from "./field-shell.tsx"

export interface DateFieldProps extends Shared {
  readonly value: string
  readonly min?: string | undefined
  readonly onValueChange: (value: string) => void
}

const turn = <Button size="sm" tone="quiet" className="w-10 px-0 md:w-9" />

export function DateField({ label, hint, error, full = false, value, min, onValueChange }: DateFieldProps) {
  const id = useId()
  const month = (value || min)?.slice(0, 7)
  return (
    <Shell id={id} label={label} hint={hint} error={error} full={full}>
      <DatePicker locale="id-ID" timeZone="Asia/Jakarta" fixedWeeks value={value || null} {...(min ? { min } : {})} {...(month ? { defaultMonth: month } : {})} onValueChange={(next) => onValueChange(typeof next === "string" ? next : "")}>
        <DatePickerTrigger
          {...wiring(id, { hint, error })}
          aria-label={`${label}, ${value ? formatDate(value) : "belum dipilih"}`}
          className={cn(
            "tnum flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-white pr-2.5 pl-3 text-start text-sm outline-none transition-[border-color] duration-150 hover:border-brand-ink focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:border-brand-ink aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:h-10",
            !value && "text-muted-foreground",
          )}
        >
          {value ? formatDate(value) : "Pilih tanggal"}
          <CalendarDays aria-hidden absoluteStrokeWidth strokeWidth={1.5} className="size-4 shrink-0 text-muted-foreground" />
        </DatePickerTrigger>
        <DatePickerContent align="start" sideOffset={4} aria-label={label} className="w-74 rounded-lg bg-popover p-3 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden">
          <div className="flex items-center justify-between">
            <CalendarPrevious render={turn} aria-label="Bulan sebelumnya">
              <ChevronLeft aria-hidden />
            </CalendarPrevious>
            <CalendarHeading className="font-semibold" />
            <CalendarNext render={turn} aria-label="Bulan berikutnya">
              <ChevronRight aria-hidden />
            </CalendarNext>
          </div>
          <CalendarGrid className="mt-1 w-full table-fixed">
            <CalendarWeekdays>{(index) => <CalendarWeekday index={index} className="h-8 text-center font-medium text-muted-foreground" />}</CalendarWeekdays>
            <CalendarWeeks>
              {(cell) => (
                <CalendarDay
                  value={cell.date}
                  className="tnum h-9 cursor-pointer rounded-md text-center font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-disabled:cursor-not-allowed data-disabled:font-normal data-disabled:text-muted-foreground data-disabled:opacity-50 data-disabled:hover:bg-transparent data-outside:invisible data-selected:bg-brand data-selected:font-bold data-selected:text-on-brand data-today:underline data-today:underline-offset-4"
                />
              )}
            </CalendarWeeks>
          </CalendarGrid>
        </DatePickerContent>
      </DatePicker>
    </Shell>
  )
}
