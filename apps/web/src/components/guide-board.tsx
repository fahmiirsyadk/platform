"use client"

import { type GuideMood, MascotGuide } from "@rent/ui"
import { MailIcon } from "lucide-react"
import type { ReactNode } from "react"

export interface Guide {
  readonly mood: GuideMood
  readonly length: number
}

interface GuideBoardProps {
  readonly guide: Guide
  readonly mail?: boolean
  readonly children: ReactNode
}

export const GuideBoard = ({ guide, mail = false, children }: GuideBoardProps) => (
  <div className="entry-board">
    <MascotGuide
      mood={guide.mood}
      gaze={guide.length / 24}
      sign={
        mail ? (
          <span className="entry-envelope">
            <MailIcon className="size-5" strokeWidth={2} absoluteStrokeWidth />
          </span>
        ) : null
      }
      signKey={guide.mood}
      className="entry-guide"
    />
    <div className="entry-card tone-plain">{children}</div>
  </div>
)
