"use client"

import { Button, type ButtonProps } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useStartTrip } from "./use-start-trip"
import type { Step, Trip } from "./state"

interface StartTripButtonProps extends Pick<ButtonProps, "tone" | "size" | "className" | "children"> {
  readonly change: Partial<Trip>
  readonly step?: Step
}

export function StartTripButton({ change, step, ...look }: StartTripButtonProps) {
  const t = useTranslations("chrome")
  const { start, going } = useStartTrip()
  return <Button {...look} busy={going && t("opening")} onClick={() => start(change, step)} />
}
