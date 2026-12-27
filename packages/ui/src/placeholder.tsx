import type { ReactNode } from "react"
import { cn } from "./cn.ts"

export const Skeleton = ({ className }: { readonly className?: string }) => <span aria-hidden="true" className={cn("skeleton block rounded", className)} />

export interface EmptyProps {
  readonly art?: ReactNode
  readonly title: string
  readonly children?: ReactNode
  readonly action?: ReactNode
}

export const Empty = ({ art, title, children, action }: EmptyProps) => (
  <div className="grid justify-items-start gap-3">
    {art}
    <h1 className="text-title">{title}</h1>
    {children ? <div className="max-w-[48ch] text-lead text-ink-soft">{children}</div> : null}
    {action ? <div className="mt-3">{action}</div> : null}
  </div>
)
