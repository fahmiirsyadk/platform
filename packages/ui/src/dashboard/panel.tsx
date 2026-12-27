import { cn } from "cn"
import type { ReactNode } from "react"
import { Frame, FrameDescription, FrameFooter, FrameHeader, FramePanel } from "./vendor/reui/frame.tsx"

export interface PanelProps {
  readonly title: string
  readonly note?: ReactNode
  readonly actions?: ReactNode
  readonly footer?: ReactNode
  readonly flush?: boolean
  readonly children: ReactNode
  readonly className?: string
}

export const Panel = ({ title, note, actions, footer, flush, children, className }: PanelProps) => (
  <section className={cn("min-w-0", className)}>
    <Frame className="h-full w-full">
      <FrameHeader className="min-h-18 flex-row flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3">
        <div className="min-w-0 flex-1 basis-40">
          <h2 className="panel-title">{title}</h2>
          {note ? <FrameDescription>{note}</FrameDescription> : null}
        </div>
        {actions ? <div className="flex min-w-0 grow flex-wrap items-center justify-end gap-2 sm:grow-0 lg:shrink-0 lg:flex-nowrap">{actions}</div> : null}
      </FrameHeader>
      <FramePanel className={cn("min-w-0", flush && "p-0")}>{children}</FramePanel>
      {footer ? <FrameFooter className="py-2">{footer}</FrameFooter> : null}
    </Frame>
  </section>
)
