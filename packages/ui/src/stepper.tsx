"use client"

import { MinusIcon, PlusIcon } from "lucide-react"
import { useUiWords } from "./language.tsx"

export interface StepperProps {
  readonly unit: string
  readonly value: number
  readonly onValueChange: (value: number) => void
  readonly min?: number
  readonly max: number
  readonly label: string
}

export const Stepper = ({ unit, value, onValueChange, min = 1, max, label }: StepperProps) => {
  const words = useUiWords()
  return (
    <div role="group" aria-label={label} className="stepper">
      <button type="button" aria-label={words.less(unit)} disabled={value <= min} onClick={() => onValueChange(value - 1)} className="stepper-key">
        <MinusIcon aria-hidden="true" className="size-5" strokeWidth={2.5} absoluteStrokeWidth />
      </button>
      <p aria-live="polite" className="stepper-value">
        <span className="display tnum text-heading">{value}</span> <span className="control text-small">{unit}</span>
      </p>
      <button type="button" aria-label={words.more(unit)} disabled={value >= max} onClick={() => onValueChange(value + 1)} className="stepper-key">
        <PlusIcon aria-hidden="true" className="size-5" strokeWidth={2.5} absoluteStrokeWidth />
      </button>
    </div>
  )
}
