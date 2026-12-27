"use client"

import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control"
import type { ReactNode } from "react"
import { cn } from "./cn.ts"

export interface SegmentedProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly onValueChange: (value: T) => void
  readonly options: ReadonlyArray<{ readonly value: T; readonly label: ReactNode; readonly icon?: ReactNode }>
  readonly className?: string
}

export function Segmented<T extends string>({ label, value, onValueChange, options, className }: SegmentedProps<T>) {
  return (
    <SegmentedControl
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        const option = options.find((o) => o.value === next)
        if (option) onValueChange(option.value)
      }}
      className={cn("segmented", className)}
    >
      <SegmentedControlIndicator className="segmented-thumb" />
      {options.map((option) => (
        <SegmentedControlItem key={option.value} value={option.value} className="segmented-item">
          {option.icon}
          {option.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}
