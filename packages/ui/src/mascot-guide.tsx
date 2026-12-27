import type { CSSProperties, ReactNode } from "react"
import { cn } from "./cn.ts"
import { mascotShell } from "./mascot.tsx"

export type GuideMood = "idle" | "typing" | "lost" | "picked"

export interface MascotGuideProps {
  readonly mood: GuideMood
  readonly gaze?: number
  readonly sign?: ReactNode
  readonly signKey?: string | undefined
  readonly className?: string
}

export const MascotGuide = ({ mood, gaze = 1, sign, signKey, className }: MascotGuideProps) => (
  <span aria-hidden="true" data-mood={mood} className={cn("guide", className)} style={{ "--gaze": Math.min(Math.max(gaze, 0), 1) } as CSSProperties}>
    {sign ? (
      <span key={signKey} className="guide-sign">
        {sign}
      </span>
    ) : null}
    <svg key={`badan-${signKey ?? ""}`} viewBox="0 0 64 64" fill="none" className="guide-body">
      <path d={mascotShell} className="guide-shell" />
      <g className="guide-eyes">
        <g className="guide-open">
          <circle cx="26.5" cy="29.5" r="3" />
          <circle cx="37.5" cy="29.5" r="3" />
        </g>
        <g className="guide-smile" strokeWidth="2.6" strokeLinecap="round">
          <path d="M23.4 30.6c1.2-2.6 5-2.6 6.2 0" />
          <path d="M34.4 30.6c1.2-2.6 5-2.6 6.2 0" />
        </g>
      </g>
    </svg>
    <span className="guide-ask">?</span>
  </span>
)
