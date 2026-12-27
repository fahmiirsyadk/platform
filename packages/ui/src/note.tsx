import type { ReactNode } from "react"
import { cn } from "./cn.ts"

export interface NoteProps {
  readonly title: ReactNode
  readonly text?: ReactNode
  readonly children?: ReactNode
  readonly className?: string
}

export const Note = ({ title, text, children, className }: NoteProps) => (
  <div className={cn("grid justify-items-start gap-2 rounded-board bg-fog p-6 md:p-8", className)}>
    <h2 className="text-lead font-semibold">{title}</h2>
    {text ? <p className="max-w-[52ch] text-ink-soft">{text}</p> : null}
    {children ? <div className="mt-3 flex flex-wrap gap-2">{children}</div> : null}
  </div>
)
