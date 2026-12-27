"use client"

import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "./cn.ts"

export interface ChipsProps<T extends string> {
  readonly label: string
  readonly value: T | null
  readonly onValueChange: (value: T) => void
  readonly options: ReadonlyArray<{ readonly value: T; readonly label: ReactNode; readonly disabled?: boolean }>
  readonly scroll?: boolean
  readonly joined?: boolean
  readonly className?: string
}

export function Chips<T extends string>({ label, value, onValueChange, options, scroll = false, joined = false, className }: ChipsProps<T>) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = row.current
    const active = scroll ? list?.querySelector<HTMLElement>('[aria-checked="true"]') : null
    if (!list || !active) return
    const box = list.getBoundingClientRect()
    const chip = active.getBoundingClientRect()
    if (chip.left < box.left) list.scrollLeft -= box.left - chip.left + 24
    else if (chip.right > box.right) list.scrollLeft += chip.right - box.right + 24
  }, [scroll, value])
  return (
    <RadioGroup<T>
      ref={row}
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next)
      }}
      className={cn("chips", scroll && "chips-scroll", joined && "chips-joined", className)}
    >
      {options.map((option) => (
        <Radio key={option.value} value={option.value} disabled={option.disabled ?? false} className="chip">
          {option.label}
        </Radio>
      ))}
    </RadioGroup>
  )
}
