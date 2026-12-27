import { cn } from "cn"
import type { ReactNode } from "react"
import { Badge } from "./vendor/reui/badge.tsx"

export type StatusTone = "neutral" | "info" | "waiting" | "failed"

export const dots = { neutral: "bg-ink-soft", info: "bg-brand", waiting: "bg-sun", failed: "bg-red-text" } as const satisfies Record<StatusTone, string>

export const Status = ({ tone = "neutral", children }: { readonly tone?: StatusTone; readonly children: ReactNode }) => (
  <Badge variant="outline" size="xl" className="gap-1.5 text-foreground">
    <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dots[tone])} />
    {children}
  </Badge>
)
