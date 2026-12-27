"use client"

import { cn } from "cn"
import { CircleAlert } from "lucide-react"
import type { ReactNode } from "react"
import { Field, FieldDescription, FieldError, FieldLabel } from "./vendor/ui/field.tsx"

export interface Shared {
  readonly label: string
  readonly hint?: ReactNode
  readonly error?: string | undefined
  readonly full?: boolean
}

export const wiring = (id: string, { hint, error }: Pick<Shared, "hint" | "error">) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-salah` : hint ? `${id}-ket` : undefined,
})

export const Line = ({ id, hint, error }: { readonly id: string } & Pick<Shared, "hint" | "error">) =>
  error ? (
    <FieldError id={`${id}-salah`} className="flex items-start gap-1.5">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {error}
    </FieldError>
  ) : hint ? (
    <FieldDescription id={`${id}-ket`}>{hint}</FieldDescription>
  ) : null

export const Shell = ({ id, label, hint, error, full, action, children }: Shared & { readonly id: string; readonly action?: ReactNode; readonly children: ReactNode }) => (
  <Field data-invalid={error ? true : undefined} className={cn("min-w-0", full && "sm:col-span-2")}>
    <div className="flex items-baseline justify-between gap-3">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {action}
    </div>
    {children}
    <Line id={id} hint={hint} error={error} />
  </Field>
)
