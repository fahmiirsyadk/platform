"use client"

import type { FinanceRange } from "@rent/domain"
import { Segmented } from "@rent/ui/dashboard"
import { useRouter, useSearchParams } from "next/navigation"
import type { ReactNode } from "react"

const ranges = [
  { value: "7", label: "7 hari" },
  { value: "30", label: "30 hari" },
  { value: "90", label: "90 hari" },
] as const satisfies ReadonlyArray<{ value: FinanceRange; label: string }>

const isRange = (value: string | null): value is FinanceRange => ranges.some((range) => range.value === value)

export function useRange(path: string): { readonly range: FinanceRange; readonly picker: ReactNode } {
  const router = useRouter()
  const wanted = useSearchParams().get("rentang")
  const range = isRange(wanted) ? wanted : "30"
  return { range, picker: <Segmented label="Rentang waktu" value={range} options={ranges} onValueChange={(next) => router.replace(`${path}?rentang=${next}`, { scroll: false })} /> }
}
