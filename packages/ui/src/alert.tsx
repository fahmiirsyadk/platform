import { CircleAlertIcon, InfoIcon, TriangleAlertIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "./cn.ts"

const icons = { info: InfoIcon, warning: TriangleAlertIcon, error: CircleAlertIcon } as const

export interface AlertProps {
  readonly tone?: keyof typeof icons
  readonly title?: string
  readonly children: ReactNode
}

export function Alert({ tone = "info", title, children }: AlertProps) {
  const Icon = icons[tone]
  return (
    <div role={tone === "error" ? "alert" : undefined} className={cn("alert", tone !== "info" && `alert-${tone}`)}>
      <Icon aria-hidden="true" strokeWidth={2} absoluteStrokeWidth />
      {title ? <strong>{title}</strong> : null}
      <div>{children}</div>
    </div>
  )
}
