"use client"

import type { DataPlan } from "@rent/domain"
import { Ribbon } from "@rent/ui"
import { Radio, RadioGroup } from "@ui-sdk/react/radio"
import { ArrowRightIcon, CheckIcon, GaugeIcon, InfinityIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { type ReactNode, useEffect, useRef } from "react"
import { OperatorLogo } from "@/components/operator-logo"
import { type Translate, useLocal } from "@/i18n/local"
import { useProductWords } from "@/lib/product"
import { DaysSelect } from "./days-select"
import { OnlyPlan } from "./only-plan"
import { PlanPanel, PlanPanels, size, tiktok } from "./plan-panel"
import { QuotaPicker } from "./quota-picker"
import type { Trip } from "./state"
import { nearest, variantKey } from "./variant"

const byPrice = (list: ReadonlyArray<DataPlan>) => [...list].sort((a, b) => a.price - b.price)

const operatorOf = (p: DataPlan, local: string) => p.operator ?? local

const variantName = (p: DataPlan, t: Translate<"plans">) => (p.data === "unlimited" ? (p.speedAfter ? t("ultra.unlimitedSpeed", { speed: p.speedAfter }) : t("ultra.trueUnlimited")) : size(p.gb))

export function UltraDoor({ plans, onOpen }: { readonly plans: ReadonlyArray<DataPlan>; readonly onOpen: () => void }) {
  const t = useTranslations("plans")
  const { rupiah } = useLocal()
  const from = byPrice(plans)[0]
  if (!from) return null
  return (
    <button type="button" onClick={onOpen} className="ultra-door">
      <Ribbon tone="ink" shape="susur" run="diam" />
      <span className="ultra-badge control">ULTRA</span>
      <span className="grid gap-0.5">
        <span className="control">{t("ultra.door")}</span>
        <span className="text-small">{t("ultra.doorSub")}</span>
        <span className="mt-2 flex flex-wrap gap-2">
          {[...new Set(plans.map((p) => operatorOf(p, t("ultra.local"))))].map((name) => (
            <span key={name} className="flex items-center">
              <OperatorLogo name={name} />
              <span className="sr-only">{name}</span>
            </span>
          ))}
        </span>
      </span>
      <span className="ultra-door-go">
        <span className="tnum text-small">
          {t.rich("ultra.from", { amount: rupiah(from.price), big: (chunks) => <span className="font-head-wide text-lead">{chunks}</span> })}
        </span>
        <span className="control flex items-center gap-1.5 text-small">
          {t("ultra.open")}
          <ArrowRightIcon aria-hidden="true" className="size-4.5" strokeWidth={2} absoluteStrokeWidth />
        </span>
      </span>
    </button>
  )
}

const promiseOf = (p: DataPlan, t: Translate<"plans">) => ({
  promise: p.data !== "unlimited" ? t("promise.fixed") : p.speedAfter ? t("promise.fup", { speed: p.speedAfter }) : t("promise.none"),
  icon: p.data === "unlimited" && !p.speedAfter ? InfinityIcon : GaugeIcon,
})

interface UltraPlansProps {
  readonly plans: ReadonlyArray<DataPlan>
  readonly current: DataPlan
  readonly chosen: boolean
  readonly trip: Trip
  readonly focus: boolean
  readonly compare: ReactNode
  readonly onPick: (id: string) => void
  readonly onShow: (id: string) => void
}

export function UltraPlans({ plans, current, chosen, trip, focus, compare, onPick, onShow }: UltraPlansProps) {
  const t = useTranslations("plans")
  const { rupiah } = useLocal()
  const { countUnits, productUnit } = useProductWords()
  const local = t("ultra.local")
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focus) heading.current?.focus()
  }, [focus])
  const shown = current.tier === "ultra" ? current : (byPrice(plans)[0] ?? current)
  const operator = operatorOf(shown, local)
  const operators = [...new Set(plans.map((p) => operatorOf(p, local)))]
  const own = plans.filter((p) => operatorOf(p, local) === operator)
  const variants = [...new Set(own.map(variantKey))].flatMap((key) => nearest(own.filter((p) => variantKey(p) === key), shown.days) ?? [])
  const lengths = own.filter((p) => variantKey(p) === variantKey(shown)).sort((a, b) => a.days - b.days)
  const cheapestVariant = byPrice(variants)[0]?.id
  const units = trip.people
  return (
    <div className="grid gap-5">
      <div className="ultra-head">
        <span className="ultra-badge control">ULTRA</span>
        <h3 ref={heading} tabIndex={-1} className="control text-lead">
          {t("ultra.choose")}
        </h3>
      </div>

      <RadioGroup<string>
        aria-label={t("ultra.networks")}
        value={operator}
        onValueChange={(name) => {
          const list = plans.filter((p) => operatorOf(p, local) === name)
          const next = nearest(list, shown.days)
          if (next) onShow(next.id)
        }}
        className="networks"
      >
        {operators.map((name) => {
          const list = plans.filter((p) => operatorOf(p, local) === name)
          return (
            <Radio key={name} value={name} className="network">
              <span aria-hidden="true" className="network-mark">
                <CheckIcon className="size-4" strokeWidth={2.5} absoluteStrokeWidth />
              </span>
              <OperatorLogo name={name} />
              <span className="grid">
                <span className="control text-lead">{name}</span>
                <span className="text-small">
                  {t.rich("ultra.summary", {
                    count: new Set(list.map(variantKey)).size,
                    amount: rupiah(byPrice(list)[0]?.price ?? 0),
                    price: (chunks) => <span className="tnum whitespace-nowrap">{chunks}</span>,
                  })}
                </span>
              </span>
            </Radio>
          )
        })}
      </RadioGroup>

      {variants.length === 1 || variants.length > 3 ? null : (
        <div className="grid gap-2">
          <p className="control text-lead">{t("ultra.howLong")}</p>
          <DaysSelect wide label={t("ultra.length")} plans={lengths} current={shown} onPick={onPick} />
        </div>
      )}

      <div className="grid gap-2">
        <div className="picker-head">
          <p className="control text-lead">{t("ultra.plansAt", { operator })}</p>
          {compare}
        </div>
        {variants.length === 1 ? (
          <OnlyPlan
            title={shown.data === "unlimited" ? t("unlimited") : size(shown.gb)}
            facts={[
              { text: promiseOf(shown, t).promise, icon: promiseOf(shown, t).icon },
              { text: tiktok(shown, t).promise, icon: tiktok(shown, t).icon },
            ]}
            price={shown.price}
            per={t("perUnit", { unit: productUnit.esim })}
          >
            <DaysSelect label={t("ultra.length")} plans={lengths} current={shown} onPick={onPick} />
          </OnlyPlan>
        ) : variants.length > 3 ? (
          <QuotaPicker label={t("ultra.plansOf", { operator })} plans={own} current={shown} chosen={chosen} onPick={onPick} />
        ) : (
          <PlanPanels label={t("ultra.plansOf", { operator })} value={chosen ? shown.id : null} onPick={onPick} count={variants.length}>
            {variants.map((plan) => (
              <PlanPanel
                key={plan.id}
                id={plan.id}
                active={chosen && plan.id === shown.id}
                best={false}
                label={variants.length > 1 && plan.id === cheapestVariant ? t("cheapest") : null}
                name={plan.data === "unlimited" ? variantName(plan, t) : t("fixed")}
                size={plan.data === "unlimited" ? t("fullSpeed") : size(plan.gb)}
                unit={plan.data === "unlimited" ? t("allDay") : t("forDays", { count: plan.days })}
                {...promiseOf(plan, t)}
                title={tiktok(plan, t).promise}
                price={plan.price}
                per={t("forDays", { count: plan.days })}
                total={units > 1 ? t("forUnits", { amount: rupiah(plan.price * units), units: countUnits("esim", units) }) : null}
              />
            ))}
          </PlanPanels>
        )}
      </div>
    </div>
  )
}
