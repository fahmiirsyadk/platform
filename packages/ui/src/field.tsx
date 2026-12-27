"use client"

import { FieldDescription, FieldError, FieldLabel, Field as Root } from "@ui-sdk/react/field"
import { Input } from "@ui-sdk/react/input"
import { Textarea } from "@ui-sdk/react/textarea"
import { CircleAlertIcon } from "lucide-react"
import type { ComponentProps, ReactNode } from "react"
import { cn } from "./cn.ts"
import { nextOnEnter } from "./next-field.ts"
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

const WrongText = ({ children }: { readonly children: ReactNode }) => (
  <>
    <CircleAlertIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />
    <span className="min-w-0">{children}</span>
  </>
)

export const Wrong = ({ id, children }: { readonly id?: string; readonly children: ReactNode }) => (
  <span id={id} className="field-wrong">
    <WrongText>{children}</WrongText>
  </span>
)

const WrongField = ({ children }: { readonly children: ReactNode }) => (
  <FieldError match className="field-wrong">
    <WrongText>{children}</WrongText>
  </FieldError>
)

export function TextField({ label, hint, note, error, icon, lead, action, full = false, enterKeyHint = "next", onKeyDown = nextOnEnter, ...input }: TextFieldProps) {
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
          <Input className="field-input" enterKeyHint={enterKeyHint} onKeyDown={onKeyDown} {...input} />
        </span>
        {hint && !error ? <FieldDescription className="field-note">{hint}</FieldDescription> : null}
      </span>
      {action ? <span className="field-action">{action}</span> : null}
      {error ? <WrongField>{error}</WrongField> : null}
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
      </span>
      {error ? <WrongField>{error}</WrongField> : null}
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
