"use client"

import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { CheckIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Badge } from "./badge.tsx"
import { cn } from "./cn.ts"

export interface Choice<T extends string> {
  readonly value: T
  readonly title: string
  readonly text: ReactNode
  readonly icon: ReactNode
  readonly disabled?: boolean
  readonly badge?: string | undefined
  readonly wide?: boolean
}

export interface ChoicePanelsProps<T extends string> {
  readonly label: string
  readonly value: T
  readonly onValueChange: (value: T) => void
  readonly options: ReadonlyArray<Choice<T>>
  readonly columns: 2 | 3
}

export function ChoicePanels<T extends string>({ label, value, onValueChange, options, columns }: ChoicePanelsProps<T>) {
  const singles = options.filter((o) => !o.wide)
  const alone = columns === 2 && singles.length % 2 === 1 ? singles.at(-1)?.value : undefined
  return (
    <div className="@container">
      <RadioGroup<T>
        aria-label={label}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onValueChange(next)
        }}
        className={cn("choices", columns === 2 ? "choices-2" : "choices-3")}
      >
        {options.map(({ value: id, title, text, icon, badge, wide = false, disabled = false }) => (
          <Radio key={id} value={id} disabled={disabled} className={cn("choice", (wide || id === alone) && "col-span-full")}>
            <span aria-hidden="true" className="choice-icon">
              {icon}
            </span>
            <span className="choice-title">
              <span className="control">{title}</span>
              {badge ? <Badge tone="sun">{badge}</Badge> : null}
            </span>
            <span aria-hidden="true" className="choice-mark">
              <CheckIcon className="size-4" strokeWidth={3} absoluteStrokeWidth />
            </span>
            <span className="choice-text">{text}</span>
          </Radio>
        ))}
      </RadioGroup>
    </div>
  )
}
