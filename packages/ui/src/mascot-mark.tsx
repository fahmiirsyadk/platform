import { cn } from "./cn.ts"
import { mascotShell } from "./mascot.tsx"

export type MascotTask = "compare" | "check" | "wait"

export interface MascotMarkProps {
  readonly task: MascotTask
  readonly className?: string
}

export const MascotMark = ({ task, className }: MascotMarkProps) =>
  task === "wait" ? (
    <svg viewBox="0 0 40 44" fill="none" aria-hidden="true" data-task={task} className={cn("mascot-mark", className)}>
      <g transform="translate(-13.5 -10)">
        <g className="mark-walk">
          <path d={mascotShell} className="mark-shell" />
          <circle cx="29" cy="29.5" r="2.9" className="mark-eye" />
          <circle cx="40" cy="29.5" r="2.9" className="mark-eye" />
        </g>
      </g>
    </svg>
  ) : task === "compare" ? (
    <svg viewBox="0 0 66 44" fill="none" aria-hidden="true" data-task={task} className={cn("mascot-mark", className)}>
      <g transform="translate(-10.7 3.44) scale(0.78)">
        <g className="mark-small">
          <path d={mascotShell} className="mark-shell" />
          <g className="mark-look-right">
            <circle cx="27.5" cy="30.5" r="3.2" className="mark-eye" />
            <circle cx="39" cy="30.5" r="3.2" className="mark-eye" />
          </g>
        </g>
      </g>
      <g transform="translate(16 -8)">
        <g className="mark-big">
          <path d={mascotShell} className="mark-shell" />
          <g className="mark-look-left">
            <circle cx="25.5" cy="29.5" r="2.9" className="mark-eye" />
            <circle cx="36.5" cy="29.5" r="2.9" className="mark-eye" />
          </g>
        </g>
      </g>
    </svg>
  ) : (
    <svg viewBox="0 0 46 44" fill="none" aria-hidden="true" data-task={task} className={cn("mascot-mark", className)}>
      <g transform="translate(-14 -8)">
        <path d={mascotShell} className="mark-shell" />
        <circle cx="26" cy="29.5" r="2.9" className="mark-eye" />
        <g className="mark-lens">
          <path d="m44 36 7.5 7.5" className="mark-gap" strokeWidth="10" strokeLinecap="round" />
          <path d="m44 36 7.5 7.5" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="38" cy="29.5" r="11" className="mark-eye" />
          <circle cx="38" cy="29.5" r="7.6" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="38" cy="29.5" r="3.8" fill="currentColor" className="mark-pupil" />
        </g>
      </g>
    </svg>
  )
