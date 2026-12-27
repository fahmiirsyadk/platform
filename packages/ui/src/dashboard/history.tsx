import { cn } from "cn"
import type { ReactNode } from "react"
import { dots, type StatusTone } from "./status.tsx"

export interface HistoryItem {
  readonly id: string
  readonly title: ReactNode
  readonly time: string
  readonly note?: ReactNode
  readonly tone: StatusTone
}

export function History({ label, items }: { readonly label: string; readonly items: ReadonlyArray<HistoryItem> }) {
  return (
    <ol aria-label={label} className="grid">
      {items.map((item, index) => (
        <li key={item.id} className="relative grid gap-0.5 pb-6 ps-6 last:pb-0">
          {index < items.length - 1 ? <span aria-hidden className="absolute start-[4.5px] top-4 -bottom-1.5 w-px bg-line" /> : null}
          <span aria-hidden className={cn("absolute start-0 top-1.5 size-2.5 rounded-full", dots[item.tone])} />
          <div className="text-small font-semibold">{item.title}</div>
          <time className="tnum text-caption text-ink-soft">{item.time}</time>
          {item.note ? <div className="text-caption text-ink-soft">{item.note}</div> : null}
        </li>
      ))}
    </ol>
  )
}
