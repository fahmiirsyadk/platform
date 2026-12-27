"use client"

import { FieldDescription, FieldError, FieldLabel, Field as Root } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import { Textarea } from "@ui-sdk/react/textarea"
import { CircleAlertIcon } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { cn } from "./cn.ts"
import { spaced, useDigits } from "./use-digits.ts"

export interface FieldBase {
  readonly label: string
  readonly error?: string | undefined
  readonly full?: boolean
}

export interface TextFieldProps extends FieldBase, Omit<ComponentProps<typeof Input>, "className" | "prefix"> {
  readonly hint?: ReactNode
  readonly note?: ReactNode
  readonly icon?: ReactNode
  readonly lead?: ReactNode
  readonly action?: ReactNode
}

export const Wrong = () => <CircleAlertIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />

export function TextField({ label, hint, note, error, icon, lead, action, full = false, ...input }: TextFieldProps) {
  const cell = (
    <>
      {icon ? (
        <span aria-hidden="true" className="field-icon">
          {icon}
        </span>
      ) : null}
      <span className="field-main">
        <FieldLabel className="field-label">{label}</FieldLabel>
        <span className="field-line">
          {lead ? <span className="field-lead">{lead}</span> : null}
          <Input className="field-input" {...input} />
        </span>
        {hint && !error ? <FieldDescription className="field-note">{hint}</FieldDescription> : null}
        {error ? (
          <FieldError match className="field-note field-wrong">
            <Wrong />
            {error}
          </FieldError>
        ) : null}
      </span>
      {action ? <span className="field-action">{action}</span> : null}
    </>
  )
  const box = { "data-error": error ? "" : undefined, className: cn("field", full && "fields-full") }
  return note ? (
    <Root invalid={Boolean(error)} className="field-set">
      <div {...box}>{cell}</div>
      <FieldDescription className="field-below">{note}</FieldDescription>
    </Root>
  ) : (
    <Root invalid={Boolean(error)} {...box}>
      {cell}
    </Root>
  )
}

export interface LongFieldProps extends FieldBase, Omit<ComponentProps<typeof Textarea>, "className"> {}

export function LongField({ label, error, full = false, ...input }: LongFieldProps) {
  return (
    <Root invalid={Boolean(error)} data-error={error ? "" : undefined} className={cn("field", full && "fields-full")}>
      <span className="field-main">
        <FieldLabel className="field-label">{label}</FieldLabel>
        <Textarea className="field-input field-long" {...input} />
        {error ? (
          <FieldError match className="field-note field-wrong">
            <Wrong />
            {error}
          </FieldError>
        ) : null}
      </span>
    </Root>
  )
}

export interface DigitsFieldProps extends Omit<TextFieldProps, "value" | "onChange" | "defaultValue"> {
  readonly value: string
  readonly onValueChange: (digits: string) => void
  readonly groups: ReadonlyArray<number>
  readonly clean?: (digits: string) => string
}

export function DigitsField({ value, onValueChange, groups, clean, ...field }: DigitsFieldProps) {
  const digits = useDigits({ value, onValueChange, clean, format: (plain) => spaced(plain, groups) })
  return <TextField {...field} {...digits} />
}
