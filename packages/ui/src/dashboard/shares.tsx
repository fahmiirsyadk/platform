import { cn } from "cn"
import { dots, type StatusTone } from "./status.tsx"

export interface Share {
  readonly label: string
  readonly value: number
  readonly tone: StatusTone
}

export interface ShareRow {
  readonly label: string
  readonly note: string
  readonly parts: ReadonlyArray<Share>
}

export function Shares({ label, rows }: { readonly label: string; readonly rows: ReadonlyArray<ShareRow> }) {
  return (
    <ul aria-label={label} className="grid gap-5">
      {rows.map((row) => {
        const total = row.parts.reduce((sum, part) => sum + part.value, 0)
        const shown = row.parts.filter((part) => part.value > 0)
        return (
          <li key={row.label} className="grid gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <span className="font-semibold">{row.label}</span>
              <span className="text-caption text-ink-soft">{row.note}</span>
            </div>
            <div className={cn("flex h-3 gap-0.5", total === 0 && "rounded-full bg-fog")}>
              {shown.map((part) => (
                <span key={part.label} aria-hidden style={{ flexGrow: part.value }} className={cn("basis-0 rounded-full", dots[part.tone])} />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption">
              {shown.map((part) => (
                <li key={part.label} className="flex items-center gap-1.5">
                  <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dots[part.tone])} />
                  <span className="text-ink-soft">{part.label}</span>
                  <span className="font-semibold">{part.value.toLocaleString("id-ID")}</span>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ul>
  )
}
