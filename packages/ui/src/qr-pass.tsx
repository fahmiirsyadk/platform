import type { ReactNode } from "react"
import { Inked } from "./inked.tsx"
import { StepMark } from "./step-title.tsx"

export interface QrPassProps {
  readonly code: ReactNode
  readonly action: ReactNode
  readonly aside?: ReactNode
  readonly steps: ReadonlyArray<{ readonly title: string; readonly text: string }>
  readonly note?: string
}

export const QrPass = ({ code, action, aside, steps, note }: QrPassProps) => (
  <div className="qr-pass">
    <div className="qr-pass-fit">
      <Inked tone="brand" shape="susur" run="diam" className="qr-pass-face">
        <div className="qr-pass-plate">{code}</div>
        {action}
      </Inked>
      <div className="qr-pass-guide">
        {aside}
        <ol className="grid gap-5">
          {steps.map(({ title, text }, i) => (
            <li key={title} className="flex gap-4">
              <StepMark n={i + 1} />
              <div className="min-w-0">
                <h3 className="text-body">{title}</h3>
                <p className="mt-1 text-small text-ink-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        {note ? <p className="max-w-[46ch] border-t border-line pt-5 text-small text-ink-soft">{note}</p> : null}
      </div>
    </div>
  </div>
)
