"use client"

import { type ReactNode, useId } from "react"
import { Wrong } from "./field.tsx"

export interface CheckFieldProps {
  readonly name?: string
  readonly checked: boolean
  readonly onCheckedChange: (checked: boolean) => void
  readonly title: string
  readonly text?: ReactNode
  readonly error?: string | undefined
}

export const CheckField = ({ name, checked, onCheckedChange, title, text, error }: CheckFieldProps) => {
  const id = useId()
  return (
    <label className="address-card cursor-pointer items-start!" data-error={error ? "" : undefined}>
      <input type="checkbox" name={name} checked={checked} aria-invalid={error ? true : undefined} aria-describedby={error ? id : undefined} onChange={(event) => onCheckedChange(event.currentTarget.checked)} className="check-box" />
      <span className="min-w-0 flex-1">
        <span className="control block">{title}</span>
        {text ? <span className="block text-small text-ink-soft">{text}</span> : null}
      </span>
      {error ? <Wrong id={id}>{error}</Wrong> : null}
    </label>
  )
}
