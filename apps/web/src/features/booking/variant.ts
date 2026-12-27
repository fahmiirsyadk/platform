import type { DataPlan } from "@rent/domain"

export const variantKey = (p: DataPlan) => `${p.data}-${p.gb}-${p.speedAfter ?? ""}`

export const nearest = (list: ReadonlyArray<DataPlan>, days: number): DataPlan | undefined => {
  const sorted = [...list].sort((a, b) => a.days - b.days || a.price - b.price)
  return sorted.find((p) => p.days >= days) ?? sorted.findLast(() => true)
}
