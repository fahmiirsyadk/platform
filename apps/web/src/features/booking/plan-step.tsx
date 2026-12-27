"use client"

import { isBookable } from "@rent/catalog"
import { useAtomValue } from "@/lib/atoms"
import { NoPlan } from "./no-plan"
import { PlanPicker } from "./plan-picker"
import { tripAtom } from "./state"

export function PlanStep() {
  const { destination, product } = useAtomValue(tripAtom)
  if (!destination) return null
  if (!isBookable(destination, product)) {
    return <NoPlan slug={destination} product={product} />
  }
  return <PlanPicker slug={destination} start />
}
