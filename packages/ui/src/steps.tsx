import type { ReactNode } from "react"
import { Ribbon } from "./ribbon.tsx"
import { StepMark } from "./step-title.tsx"

export interface StepsProps {
  readonly items: ReadonlyArray<{ readonly title: string; readonly text: string }>
  readonly photo?: ReactNode
}

export function Steps({ items, photo }: StepsProps) {
  const list = (
    <ol className="steps">
      {items.map(({ title, text }, i) => (
        <li key={title} className="steps-item">
          <StepMark n={i + 1} />
          <div>
            <h3 className="text-body">{title}</h3>
            <p className="mt-1.5 text-small text-ink-soft">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  )
  if (!photo) return list
  return (
    <div className="steps-board tone-ink field-ink">
      <Ribbon tone="ink" shape="susur" run="diam" />
      {list}
      <div className="steps-photo">{photo}</div>
    </div>
  )
}
