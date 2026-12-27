import { cn } from "cn"
import type { ReactNode } from "react"

export interface Detail {
  readonly label: string
  readonly value: ReactNode
  readonly total?: boolean
}

export function Details({ items, amounts }: { readonly items: ReadonlyArray<Detail>; readonly amounts?: boolean }) {
  return (
    <dl className={cn("text-small", amounts ? "grid gap-2" : "grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6")}>
      {items.map((item, index) => (
        <div
          key={`${index}-${item.label}`}
          className={cn(
            amounts ? "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6" : "grid gap-0.5 sm:col-span-2 sm:grid-cols-subgrid sm:gap-x-6",
            item.total && "border-t border-line pt-2 font-semibold",
          )}
        >
          <dt className={cn(!item.total && "text-ink-soft")}>{item.label}</dt>
          <dd className={cn("tnum min-w-0", amounts ? "text-right whitespace-nowrap" : "wrap-anywhere")}>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
