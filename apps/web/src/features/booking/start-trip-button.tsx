"use client"

import type { ReactNode } from "react"
import { useStartTrip } from "./use-start-trip"
import type { Step, Trip } from "./state"

interface StartTripButtonProps {
  readonly change: Partial<Trip>
  readonly step?: Step
  readonly className: string
  readonly children: ReactNode
}

export function StartTripButton({ change, step, className, children }: StartTripButtonProps) {
  const start = useStartTrip()
  return (
    <button type="button" onClick={() => start(change, step)} className={className}>
      {children}
    </button>
  )
}
