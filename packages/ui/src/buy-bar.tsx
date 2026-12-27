import type { ReactNode } from "react"

export interface BuyBarProps {
  readonly shown: boolean
  readonly title: ReactNode
  readonly price: ReactNode
  readonly note?: ReactNode
  readonly children: ReactNode
}

export const BuyBar = ({ shown, title, price, note, children }: BuyBarProps) => (
  <div className="buy-bar" data-shown={shown || undefined} inert={!shown}>
    <div className="min-w-0 flex-1">
      <p className="line-clamp-2 text-caption leading-snug">{title}</p>
      <p className="tnum flex flex-wrap items-baseline gap-x-2">
        <span className="text-lead leading-tight font-semibold">{price}</span>
        {note ? <span className="text-caption text-ink-soft">{note}</span> : null}
      </p>
    </div>
    {children}
  </div>
)
