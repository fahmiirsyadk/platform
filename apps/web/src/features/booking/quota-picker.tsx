"use client"

import type { DataPlan } from "@rent/domain"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { CheckIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { type Translate, useLocal } from "@/i18n/local"
import { DaysSelect } from "./days-select"
import { size } from "./plan-panel"
import { nearest, variantKey } from "./variant"

interface QuotaPickerProps {
  readonly label: string
  readonly plans: ReadonlyArray<DataPlan>
  readonly current: DataPlan
  readonly chosen: boolean
  readonly onPick: (id: string) => void
}

const note = (p: DataPlan, t: Translate<"plans">) => (p.data === "daily" ? t("perDay") : p.data === "fixed" ? t("quota.total") : p.speedAfter ? t("quota.then", { speed: p.speedAfter }) : t("quota.nonstop"))

export function QuotaPicker({ label, plans, current, chosen, onPick }: QuotaPickerProps) {
  const t = useTranslations("plans")
  const { rupiah } = useLocal()
  const groups = [...Map.groupBy(plans, variantKey)].map(([key, list]) => ({ key, list: [...list].sort((a, b) => a.days - b.days) }))
  const shown = groups.flatMap(({ key, list }) => {
    const plan = key === variantKey(current) ? (list.find((p) => p.days === current.days) ?? nearest(list, current.days)) : nearest(list, current.days)
    return plan ? [{ key, list, plan }] : []
  })
  return (
    <RadioGroup<string>
      aria-label={label}
      value={chosen ? variantKey(current) : null}
      onValueChange={(key) => {
        const next = shown.find((group) => group.key === key)
        if (next) onPick(next.plan.id)
      }}
      className="quotas"
    >
      {shown.map(({ key, list, plan }) => {
        const name = plan.data === "unlimited" ? t("unlimited") : size(plan.gb)
        const span = note(plan, t)
        return (
          <div key={key} className="quota" data-on={(chosen && key === variantKey(current)) || undefined}>
            <Radio value={key} className="quota-pick">
              <span className="quota-size">
                <span className="display" data-words={plan.data === "unlimited" || undefined}>{name}</span> <span className="quota-note control">{span}</span>
                <span className="quota-price tnum">{rupiah(plan.price)}</span>
              </span>
              <span aria-hidden="true" className="quota-mark">
                <CheckIcon strokeWidth={2.5} absoluteStrokeWidth />
              </span>
            </Radio>
            <DaysSelect label={t("quota.length", { name, note: span })} plans={list} current={plan} onPick={onPick} />
          </div>
        )
      })}
    </RadioGroup>
  )
}
