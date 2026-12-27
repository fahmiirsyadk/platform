import { Ribbon } from "@rent/ui"
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { useLocal } from "@/i18n/local"

interface OnlyPlanProps {
  readonly name?: string
  readonly title: string
  readonly note?: string
  readonly facts: ReadonlyArray<{ readonly text: string; readonly icon: LucideIcon }>
  readonly price: number
  readonly per: string
  readonly children?: ReactNode
}

export const OnlyPlan = ({ name, title, note, facts, price, per, children }: OnlyPlanProps) => {
  const { rupiah } = useLocal()
  return (
    <div className="only-plan tone-brand">
      <Ribbon tone="brand" shape="belok" run="diam" />
      <div className="grid gap-3">
        <div>
          {name ? <p className="control">{name}</p> : null}
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="display text-title">{title}</span>
            {note ? <span className="control">{note}</span> : null}
          </p>
        </div>
        <ul className="grid gap-1.5 text-small">
          {facts.map(({ text, icon: Icon }) => (
            <li key={text} className="flex items-center gap-2">
              <Icon aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
              {text}
            </li>
          ))}
        </ul>
      </div>
      <div className="only-plan-price">
        {children}
        <p className="tnum">
          <span className="font-head-wide text-lead">{rupiah(price)}</span> <span className="inline-block text-small whitespace-nowrap">{per}</span>
        </p>
      </div>
    </div>
  )
}
