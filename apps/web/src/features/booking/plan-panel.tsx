"use client"

import type { DataPlan } from "@rent/domain"
import { Mascot, Ribbon, cn } from "@rent/ui"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { BanIcon, CheckIcon, type LucideIcon, SmartphoneIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { type Translate, useLocal } from "@/i18n/local"

export const size = (gb: number) => (gb < 1 ? `${gb * 1000} MB` : `${gb} GB`)

export const tiktok = (plan: DataPlan, t: Translate<"plans">): { readonly promise: string; readonly icon: LucideIcon } => {
  switch (plan.tiktok) {
    case "none":
      return { promise: t("tiktok.none"), icon: BanIcon }
    case "ios":
      return { promise: t("tiktok.ios"), icon: SmartphoneIcon }
    case "ios17":
      return { promise: t("tiktok.ios17"), icon: SmartphoneIcon }
    default:
      return { promise: t("tiktok.all"), icon: SmartphoneIcon }
  }
}

interface PlanPanelProps {
  readonly id: string
  readonly active: boolean
  readonly best: boolean
  readonly label: string | null
  readonly name: string
  readonly size: string
  readonly unit: string
  readonly promise: string
  readonly icon: LucideIcon
  readonly title: string
  readonly price: number
  readonly per: string
  readonly total: string | null
}

export const PlanPanel = ({ id, active, best, label, name, size, unit, promise, icon: Icon, title, price, per, total }: PlanPanelProps) => {
  const t = useTranslations("plans")
  const { rupiah } = useLocal()
  return (
    <Radio value={id} className="plan">
      {active ? <Ribbon tone="brand" shape="belok" run={0} className="-z-1 rounded-[inherit]" /> : null}
      <span className="plan-name">
        <span className="control text-lead">{name}</span>
        {label ? (
          <span className="plan-label control" data-best={best || undefined}>
            {label}
          </span>
        ) : null}
      </span>
      <Mascot mood={active ? "happy" : "calm"} size={44} className="plan-mascot" />
      <span className="plan-quota">
        <span className="display plan-size">{size}</span>
        <span className="plan-unit control">{unit}</span>
      </span>
      <span className="plan-use">
        <span className="plan-promise">
          <Icon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
          {promise}
        </span>
        <span className="text-small">{title}</span>
      </span>
      <span className="plan-price tnum">
        <span className="flex flex-wrap items-baseline gap-x-1.5 leading-tight">
          <span className="font-head-wide text-lead">{rupiah(price)}</span> <span className="text-small whitespace-nowrap">{per}</span>
        </span>
        {total ? <span className="text-caption">{total}</span> : null}
      </span>
      <span aria-hidden="true" className="plan-pick control">
        {active ? (
          <>
            <CheckIcon className="size-4.5" strokeWidth={2.5} absoluteStrokeWidth />
            {t("chosen")}
          </>
        ) : (
          t("choose")
        )}
      </span>
    </Radio>
  )
}

export const PlanPanels = ({ label, value, onPick, count, children }: { readonly label: string; readonly value: string | null; readonly onPick: (id: string) => void; readonly count: number; readonly children: ReactNode }) => (
  <RadioGroup<string>
    aria-label={label}
    value={value}
    onValueChange={(id) => {
      if (id !== null) onPick(id)
    }}
    className={cn("plans", count === 3 && "plans-trio")}
  >
    {children}
  </RadioGroup>
)
