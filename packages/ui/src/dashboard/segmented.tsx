"use client"

import { cn } from "cn"
import type { ReactNode } from "react"
import { ToggleGroup, ToggleGroupItem } from "./vendor/ui/toggle-group.tsx"

export interface SegmentedProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly onValueChange: (value: T) => void
  readonly options: ReadonlyArray<{ readonly value: T; readonly label: ReactNode }>
  readonly many?: boolean
}

export function Segmented<T extends string>({ label, value, onValueChange, options, many = false }: SegmentedProps<T>) {
  const group = (
    <ToggleGroup
      aria-label={label}
      variant={many ? "default" : "outline"}
      spacing={many ? 1 : 0}
      deselectable={false}
      value={[value]}
      onValueChange={(next: ReadonlyArray<string>) => {
        const option = options.find((o) => o.value === next[0])
        if (option) onValueChange(option.value)
      }}
      className="bg-white"
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value} className={cn("segment h-11 md:h-10", many ? "px-3" : "px-4!")}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
  return many ? <div className="-mx-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:-mx-8 md:px-8">{group}</div> : group
}
