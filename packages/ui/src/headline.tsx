import type { CSSProperties, ReactNode } from "react"
import { cn } from "./cn.ts"

export interface HeadlineProps {
  readonly id?: string
  readonly as?: "h1" | "h2" | "h3" | "p"
  readonly children: ReactNode
  readonly script: string
  readonly center?: boolean
  readonly ink?: "script" | "ink" | "white"
  readonly className?: string
}

export const Headline = ({ id, as: Tag = "h2", children, script, center, ink = "script", className }: HeadlineProps) => (
  <Tag id={id} style={ink === "script" ? undefined : ({ "--script": `var(--color-${ink})`, "--lap": "0.04em" } as CSSProperties)} className={cn("headline", center && "headline-center", className)}>
    <span>{children} </span>
    <span className="headline-script">{script}</span>
  </Tag>
)
