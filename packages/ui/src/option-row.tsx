"use client"

import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import type { ReactNode } from "react"
import { cn } from "./cn.ts"

export interface RowOption<T extends string> {
  readonly value: T
  readonly title: string
  readonly description?: ReactNode
  readonly aside?: ReactNode
  readonly disabled?: boolean
}

export interface OptionRowsProps<T extends string> {
  readonly label: string
  readonly value: T | null
  readonly onValueChange: (value: T) => void
  readonly options: ReadonlyArray<RowOption<T>>
  readonly className?: string
}

export function OptionRows<T extends string>({ label, value, onValueChange, options, className }: OptionRowsProps<T>) {
  return (
    <RadioGroup<T>
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next)
      }}
      className={cn("grid border-t border-line", className)}
    >
      {options.map(({ value: id, title, description, aside, disabled = false }) => (
        <Radio
          key={id}
          value={id}
          disabled={disabled}
          className="group flex min-h-16 w-full cursor-pointer flex-wrap items-center gap-x-4 sm:flex-nowrap border-b border-line px-1 py-3.5 text-left transition-[background-color] duration-150 ease-out hover:bg-fog data-disabled:cursor-not-allowed data-disabled:opacity-50"
        >
          <span aria-hidden="true" className="size-[22px] shrink-0 rounded-full border-[1.5px] border-field bg-white transition-[border-width,border-color] duration-150 ease-out group-aria-checked:border-[7px] group-aria-checked:border-ink" />
          <span className="grid min-w-0 flex-1 basis-[60%]">
            <span className="font-semibold">{title}</span>
            {description ? <span className="text-small leading-snug text-ink-soft">{description}</span> : null}
          </span>
          {aside ? <span className="tnum shrink-0 text-small text-ink-soft max-sm:basis-full max-sm:pl-10">{aside}</span> : null}
        </Radio>
      ))}
    </RadioGroup>
  )
}
