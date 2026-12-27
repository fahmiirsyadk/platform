"use client"

import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { InfoIcon } from "lucide-react"
import type { ReactNode } from "react"

export interface HintProps {
  readonly text: string
  readonly children: ReactNode
}

export function Hint({ text, children }: HintProps) {
  return (
    <Tooltip>
      <TooltipTrigger type="button" className="inline-flex cursor-help items-center gap-1.5 align-bottom">
        {children}
        <InfoIcon aria-hidden="true" className="size-4 shrink-0 text-brand-ink" strokeWidth={2} absoluteStrokeWidth />
      </TooltipTrigger>
      <TooltipContent className="pop tip">{text}</TooltipContent>
    </Tooltip>
  )
}
