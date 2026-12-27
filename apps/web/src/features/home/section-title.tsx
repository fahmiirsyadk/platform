import { Headline } from "@rent/ui"
import type { ReactNode } from "react"

interface SectionTitleProps {
  readonly id: string
  readonly children: ReactNode
  readonly text?: ReactNode
  readonly note?: ReactNode
  readonly aside?: ReactNode
  readonly script?: string
}

export const SectionTitle = ({ id, children, text, note, aside, script }: SectionTitleProps) => (
  <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
    <div>
      {script ? (
        <Headline id={id} script={script}>
          {children}
        </Headline>
      ) : (
        <h2 id={id} className="display text-heading">
          {children}
        </h2>
      )}
      {text ? <p className="mt-4 max-w-[44ch] text-lead">{text}</p> : null}
      {note}
    </div>
    {aside}
  </div>
)
