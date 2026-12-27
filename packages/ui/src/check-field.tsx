import { CircleAlertIcon } from "lucide-react"
import type { ReactNode } from "react"

export interface CheckFieldProps {
  readonly checked: boolean
  readonly onCheckedChange: (checked: boolean) => void
  readonly title: string
  readonly text?: ReactNode
  readonly error?: string | undefined
}

export const CheckField = ({ checked, onCheckedChange, title, text, error }: CheckFieldProps) => (
  <label className="address-card cursor-pointer flex-nowrap! items-start!" data-error={error ? "" : undefined}>
    <input type="checkbox" checked={checked} aria-invalid={error ? true : undefined} onChange={(event) => onCheckedChange(event.currentTarget.checked)} className="check-box" />
    <span className="min-w-0">
      <span className="control block">{title}</span>
      {text ? <span className="block text-small text-ink-soft">{text}</span> : null}
      {error ? <span className="field-note field-wrong mt-1"><CircleAlertIcon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />{error}</span> : null}
    </span>
  </label>
)
