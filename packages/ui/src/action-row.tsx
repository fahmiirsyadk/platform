import { ChevronRightIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "./cn.ts"

export interface ActionRowProps {
  readonly icon: ReactNode
  readonly title: string
  readonly text?: string
  readonly onClick: () => void
  readonly className?: string
}

export const ActionRow = ({ icon, title, text, onClick, className }: ActionRowProps) => (
  <button type="button" aria-haspopup="dialog" onClick={onClick} className={cn("action-row", className)}>
    <span aria-hidden="true" className="pickup-icon">
      {icon}
    </span>
    <span className="grid min-w-0 flex-1">
      <span className="control">{title}</span>
      {text ? <span className="text-small text-ink-soft">{text}</span> : null}
    </span>
    <ChevronRightIcon aria-hidden="true" className="action-row-go" strokeWidth={2} absoluteStrokeWidth />
  </button>
)
