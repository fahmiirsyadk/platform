"use client"

import { useAtomInitialValues } from "@/lib/atoms"
import { useHydrated } from "@/lib/use-hydrated"
import { type Trip, tripAtom } from "./state"

export function TripSeed({ trip }: { readonly trip: Trip }) {
  const arrived = useHydrated()
  useAtomInitialValues(arrived ? [] : [[tripAtom, trip]])
  return null
}
