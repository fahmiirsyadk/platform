"use client"

import type { DataPlan } from "@rent/domain"
import { Button, MascotMark, Sheet, cn } from "@rent/ui"
import { CheckIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { type CSSProperties, useState } from "react"
import { type Translate, useLocal } from "@/i18n/local"

type Tier = NonNullable<DataPlan["tier"]>

const tiers: ReadonlyArray<Tier> = ["go", "max", "ultra"]

const tiktokText = (plan: DataPlan | undefined, t: Translate<"plans">): string => {
  switch (plan?.tiktok) {
    case "none":
      return t("tiktokShort.none")
    case "ios":
      return t("tiktokShort.ios")
    case "ios17":
      return t("tiktokShort.ios17")
    default:
      return t("tiktokShort.all")
  }
}

const cheapest = (list: ReadonlyArray<DataPlan>) => [...list].sort((a, b) => a.price - b.price)[0]

interface TierCompareProps {
  readonly plans: ReadonlyArray<DataPlan>
  readonly current: DataPlan
  readonly onPick: (id: string) => void
}

export function TierCompare({ plans, current, onPick }: TierCompareProps) {
  const t = useTranslations("plans")
  const { listAll, rupiah } = useLocal()
  const [open, setOpen] = useState(false)
  const shown = tiers.filter((tier) => plans.some((p) => p.tier === tier))
  if (shown.length < 2) return null
  const best = (tier: Tier): DataPlan | undefined => {
    const own = plans.filter((p) => p.tier === tier)
    const sameDays = own.filter((p) => p.days === current.days)
    return sameDays.find((p) => p.data === current.data && p.gb === current.gb) ?? cheapest(sameDays) ?? cheapest(own)
  }
  const operators = [...new Set(plans.filter((p) => p.tier === "ultra").flatMap((p) => p.operator ?? []))]
  const network: Record<Tier, string> = {
    go: t("compare.network.go"),
    max: t("compare.network.max"),
    ultra: operators.length > 0 ? listAll(operators) : t("ultra.local"),
  }
  const rows: ReadonlyArray<readonly [string, (tier: Tier) => string]> = [
    [t("compare.rows.speed"), (tier) => t(`compare.speed.${tier}`)],
    [t("compare.rows.network"), (tier) => network[tier]],
    [t("compare.rows.tiktok"), (tier) => tiktokText(best(tier), t)],
    [t("compare.rows.fit"), (tier) => t(`compare.fit.${tier}`)],
  ]
  const names = listAll(shown.map((tier) => tier.toUpperCase()))
  return (
    <>
      <Button tone="sun" size="sm" aria-haspopup="dialog" aria-label={t("compare.buttonAria", { names })} onClick={() => setOpen(true)}>
        <MascotMark task="compare" />
        {t("compare.button")}
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={t("compare.title", { names })}
        description={t("compare.about")}
        wide
        footer={
          <>
            {shown.map((tier) => {
              const plan = best(tier)
              const here = current.tier === tier
              return (
                <Button
                  key={tier}
                  tone={here ? "brand" : "white"}
                  onClick={() => {
                    if (plan) onPick(plan.id)
                    setOpen(false)
                  }}
                >
                  {here ? <CheckIcon aria-hidden="true" className="size-4.5" strokeWidth={2.5} absoluteStrokeWidth /> : null}
                  {here ? t("compare.picked", { tier: tier.toUpperCase() }) : t("compare.pick", { tier: tier.toUpperCase() })}
                </Button>
              )
            })}
          </>
        }
      >
        <div className="compare-scroll">
          <table className="compare-table" style={{ "--tiers": shown.length } as CSSProperties}>
            <thead>
              <tr>
                <td />
                {shown.map((tier) => {
                  const plan = best(tier)
                  return (
                    <th key={tier} scope="col" className={cn(current.tier === tier && "compare-current")}>
                      <span className="control block text-lead">{tier.toUpperCase()}</span>
                      {plan ? <span className="tnum block text-caption font-normal">{t("compare.price", { amount: rupiah(plan.price), count: plan.days })}</span> : null}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, cell]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {shown.map((tier) => (
                    <td key={tier} className={cn(current.tier === tier && "compare-current")}>
                      {cell(tier)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.includes("go") && shown.includes("max") ? <p className="text-small text-ink-soft">{t("compare.both")}</p> : null}
      </Sheet>
    </>
  )
}
