"use client"

import { Switch, SwitchThumb } from "@ui-sdk/react/switch"
import type { ReactNode } from "react"
import { cn } from "./cn.ts"

export interface ToggleProps {
  readonly checked: boolean
  readonly onCheckedChange: (checked: boolean) => void
  readonly children: ReactNode
  readonly className?: string
}

export function Toggle({ checked, onCheckedChange, children, className }: ToggleProps) {
  return (
    <label className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-4", className)}>
      <span>{children}</span>
      <Switch checked={checked} onCheckedChange={(next) => onCheckedChange(next)} className="toggle">
        <SwitchThumb className="toggle-thumb" />
      </Switch>
    </label>
  )
}
