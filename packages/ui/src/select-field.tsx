"use client"

import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator, ComboboxItemText, ComboboxLabel, ComboboxList, ComboboxTrigger } from "@ui-sdk/react/combobox"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import { cn } from "./cn.ts"
import { type FieldBase, Wrong } from "./field.tsx"
import { useUiWords } from "./language.tsx"

export interface SelectFieldProps extends FieldBase {
  readonly name?: string
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly placeholder: string
  readonly options: ReadonlyArray<string>
  readonly disabled?: boolean
  readonly mark?: (option: string) => ReactNode
  readonly open?: boolean
  readonly onOpenChange?: (open: boolean) => void
}

export function SelectField({ name, label, placeholder, options, error, value, onValueChange, disabled = false, full = false, mark, open, onOpenChange }: SelectFieldProps) {
  const words = useUiWords()
  const id = useId()
  const [own, setOwn] = useState(false)
  const [searching, setSearching] = useState(false)
  const content = useRef<HTMLDivElement>(null)
  const shown = open ?? own
  const toggle = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }
  useEffect(() => {
    if (!shown) return setSearching(false)
    if (!matchMedia("(pointer: coarse)").matches) return
    const frame = requestAnimationFrame(() => content.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [shown])
  const [cell, setCell] = useState<HTMLDivElement | null>(null)
  return (
    <Combobox value={value === "" ? null : value} onValueChange={(next) => onValueChange(typeof next === "string" ? next : "")} disabled={disabled} open={shown} onOpenChange={(next) => toggle(next)} presentation="auto" autoHighlight="always" announcement={(change) => (change.type === "results" ? (change.count === 0 ? words.notFound : words.results(change.count)) : null)}>
      <div ref={setCell} data-error={error ? "" : undefined} className={cn("field field-pick", full && "fields-full")}>
        <span className="field-main">
          <ComboboxLabel
            className="field-label"
            onClick={(event) => {
              event.preventDefault()
              if (!disabled) toggle(true)
            }}
          >
            {label}
          </ComboboxLabel>
          <span className="field-line">
            <ComboboxInput name={name} className="field-input" inputMode={searching ? "search" : "none"} onPointerDown={() => setSearching(shown)} placeholder={placeholder} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-salah` : undefined} onFocus={(event) => event.currentTarget.select()} />
          </span>
        </span>
        {mark && value !== "" ? <span className="field-mark">{mark(value)}</span> : null}
        <ComboboxTrigger aria-label={words.openList(label)} className="field-end">
          <ChevronDownIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />
        </ComboboxTrigger>
        {error ? <Wrong id={`${id}-salah`}>{error}</Wrong> : null}
      </div>
      <ComboboxContent ref={content} tabIndex={-1} anchor={cell} sideOffset={6} data-title={label} className="picker tone-plain">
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
