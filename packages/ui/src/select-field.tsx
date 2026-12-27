"use client"

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator, ComboboxItemText, ComboboxLabel, ComboboxList, ComboboxTrigger } from "@ui-sdk/react/combobox"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { type ReactNode, useId, useState } from "react"
import { cn } from "./cn.ts"
import { type FieldBase, Wrong } from "./field.tsx"
import { useUiWords } from "./language.tsx"

export interface SelectFieldProps extends FieldBase {
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly placeholder: string
  readonly options: ReadonlyArray<string>
  readonly disabled?: boolean
  readonly mark?: (option: string) => ReactNode
}

export function SelectField({ label, placeholder, options, error, value, onValueChange, disabled = false, full = false, mark }: SelectFieldProps) {
  const words = useUiWords()
  const id = useId()
  const [cell, setCell] = useState<HTMLDivElement | null>(null)
  return (
    <Combobox value={value === "" ? null : value} onValueChange={(next) => onValueChange(typeof next === "string" ? next : "")} disabled={disabled} presentation="auto" autoHighlight="always" announcement={(change) => (change.type === "results" ? (change.count === 0 ? words.notFound : words.results(change.count)) : null)}>
      <div ref={setCell} data-error={error ? "" : undefined} className={cn("field field-pick", full && "fields-full")}>
        <span className="field-main">
          <ComboboxLabel className="field-label">{label}</ComboboxLabel>
          <span className="field-line">
            <ComboboxInput className="field-input" placeholder={placeholder} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-salah` : undefined} onFocus={(event) => event.currentTarget.select()} />
          </span>
          {error ? (
            <span id={`${id}-salah`} className="field-note field-wrong">
              <Wrong />
              {error}
            </span>
          ) : null}
        </span>
        {mark && value !== "" ? <span className="field-mark">{mark(value)}</span> : null}
        <ComboboxTrigger aria-label={words.openList(label)} className="field-end">
          <ChevronDownIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />
        </ComboboxTrigger>
      </div>
      <ComboboxContent anchor={cell} sideOffset={6} data-title={label} className="picker tone-plain">
        <ComboboxEmpty className="picker-empty">{words.tryAnother}</ComboboxEmpty>
        <ComboboxList aria-label={label} className="picker-list">
          {options.map((option) => (
            <ComboboxItem key={option} value={option} label={option} className="picker-item">
              <ComboboxItemText className="min-w-0 flex-1" />
              {mark?.(option)}
              <ComboboxItemIndicator className="picker-check">
                <CheckIcon aria-hidden="true" strokeWidth={2.5} absoluteStrokeWidth />
              </ComboboxItemIndicator>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
