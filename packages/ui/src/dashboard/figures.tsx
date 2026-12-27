import { cn } from "cn"
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react"
import type { ReactNode } from "react"
import { Frame, FramePanel } from "./vendor/reui/frame.tsx"

export interface Figure {
  readonly label: string
  readonly value: string
  readonly note: ReactNode
  readonly change?: number | undefined
}

const Change = ({ value }: { readonly value: number }) => {
  const Icon = value > 0 ? ArrowUpRight : value < 0 ? ArrowDownRight : Minus
  return (
    <span className="inline-flex items-center gap-0.5 text-caption font-semibold text-ink">
      <Icon aria-hidden className="size-4 text-brand-ink" />
      <span className="sr-only">{value > 0 ? "Naik" : value < 0 ? "Turun" : "Tetap"}</span>
      {Math.abs(value)}%
    </span>
  )
}

export const Figures = ({ label, items, className }: { readonly label: string; readonly items: ReadonlyArray<Figure>; readonly className?: string }) => (
  <Frame className={cn("w-full", className)}>
    <FramePanel className="p-0">
      <dl aria-label={label} className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => (
          <div key={item.label} className="grid content-start gap-1 bg-white p-4">
            <dt className="text-caption text-ink-soft">{item.label}</dt>
            <dd className="flex flex-wrap items-baseline gap-x-2">
              <span className="tnum text-heading font-semibold">{item.value}</span>
              {item.change === undefined ? null : <Change value={item.change} />}
            </dd>
            <dd className="text-caption text-ink-soft">{item.note}</dd>
          </div>
        ))}
      </dl>
    </FramePanel>
  </Frame>
)
