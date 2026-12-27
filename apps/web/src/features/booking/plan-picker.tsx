"use client"

import { areaPlansFor, cheapestWifi, plansFor, recommendedWifi } from "@rent/catalog"
import { type DataPlan, type WifiPlan, rentalDays } from "@rent/domain"
import { Segmented, cn, textLinkClass } from "@rent/ui"
import { ArrowLeftIcon, CheckIcon, GaugeIcon, InfinityIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { EsimDevices } from "@/components/esim-devices"
import { useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { tierName, useProductWords } from "@/lib/product"
import { AreaBar, AreaCorner } from "./area-picker"
import { OnlyPlan } from "./only-plan"
import { PlanPanel, PlanPanels, size, tiktok } from "./plan-panel"
import { QuotaPicker } from "./quota-picker"
import { type Trip, suggestedPlan, tripAtom, unitsFor } from "./state"
import { TierCompare } from "./tier-compare"
import { UltraDoor, UltraPlans } from "./ultra-plans"
import { nearest, variantKey } from "./variant"

const quotaKey = variantKey

type QuotaType = "unlimited" | "fixed"
const typeOf = (p: DataPlan): QuotaType => (p.data === "fixed" ? "fixed" : "unlimited")

const cheapest = <P extends DataPlan>(list: ReadonlyArray<P>) => [...list].sort((a, b) => a.price - b.price)[0]

const icons = { savvy: InfinityIcon, plus: GaugeIcon, ultra: InfinityIcon } as const

function WifiPlans({ plans, chosen, trip, onPick }: { readonly plans: ReadonlyArray<WifiPlan>; readonly chosen: string | null; readonly trip: Trip; readonly onPick: (id: string) => void }) {
  const t = useTranslations("plans")
  const { rupiah } = useLocal()
  const { countUnits } = useProductWords()
  const useOf = (tier: WifiPlan["tier"]) => ({ label: t(`wifi.use.${tier}.label`), unit: t(`wifi.use.${tier}.unit`), promise: t(`wifi.use.${tier}.promise`), title: t(`wifi.use.${tier}.title`), icon: icons[tier] })
  const quotaOf = ({ tier, dailyMb }: WifiPlan): string => (dailyMb === undefined ? t(`wifi.use.${tier}.quota`) : dailyMb < 1000 ? `${dailyMb} MB` : `${dailyMb / 1000} GB`)
  const days = trip.start && trip.end ? rentalDays(trip.start, trip.end) : null
  const several = plans.length > 1
  const best = several ? recommendedWifi(plans, trip.people)?.id : undefined
  const cheapest = several ? cheapestWifi(plans, trip.people)?.id : undefined
  const only = plans.length === 1 && plans[0]?.id === chosen ? plans[0] : null
  if (only) {
    const use = useOf(only.tier)
    return <OnlyPlan name={tierName[only.tier]} title={quotaOf(only)} note={use.unit} facts={[{ text: use.promise, icon: use.icon }, { text: use.title, icon: CheckIcon }]} price={only.pricePerDay} per={t("perDay")} />
  }
  return (
    <PlanPanels label={t("wifi.label")} value={chosen} onPick={onPick} count={plans.length}>
      {plans.map((plan) => {
        const use = useOf(plan.tier)
        const units = unitsFor(plan, trip.people)
        return (
          <PlanPanel
            key={plan.id}
            id={plan.id}
            active={plan.id === chosen}
            best={plan.id === best}
            label={!several ? null : plan.id === best ? t("recommended") : plan.id === cheapest ? t("cheapest") : use.label}
            name={tierName[plan.tier]}
            size={quotaOf(plan)}
            unit={use.unit}
            promise={use.promise}
            icon={use.icon}
            title={use.title}
            price={plan.pricePerDay}
            per={t("perDay")}
            total={days ? t("wifi.total", { amount: rupiah(plan.pricePerDay * units * days), count: days }) : units > 1 ? t("wifi.needs", { units: countUnits("wifi", units) }) : null}
          />
        )
      })}
    </PlanPanels>
  )
}

const esimTierOf = (plan: DataPlan): "go" | "max" | null => (plan.tier && plan.tier !== "ultra" ? plan.tier : null)

const order = { go: 0, max: 1 } as const

function DataPlans({ plans, current, chosen, trip, moved, onPick, onShow, onUltra }: { readonly plans: ReadonlyArray<DataPlan>; readonly current: DataPlan; readonly chosen: boolean; readonly trip: Trip; readonly moved: boolean; readonly onPick: (id: string) => void; readonly onShow: (id: string) => void; readonly onUltra: (id: string) => void }) {
  const t = useTranslations("plans")
  const { rupiah } = useLocal()
  const { countUnits, productUnit } = useProductWords()
  const heading = useRef<HTMLParagraphElement>(null)
  const ultra = current.tier === "ultra"
  useEffect(() => {
    if (moved && !ultra) heading.current?.focus({ preventScroll: true })
  }, [moved, ultra])
  const common = plans.filter((p) => p.tier !== "ultra")
  const local = plans.filter((p) => p.tier === "ultra")
  const compare =
    current.kind === "esim" ? (
      <div className="picker-tools">
        <EsimDevices compact>{t("checkPhone")}</EsimDevices>
        <TierCompare plans={plans} current={current} onPick={onPick} />
      </div>
    ) : null

  if (local.length > 0 && (ultra || common.length === 0)) return <UltraPlans compare={compare} plans={local} current={current} chosen={chosen} trip={trip} focus={moved} onPick={onPick} onShow={onShow} />

  const kinds = [...new Set(common.map(typeOf))]
  const type = typeOf(current)
  const likely = (list: ReadonlyArray<DataPlan>) => cheapest(list.filter((p) => p.tier === current.tier)) ?? cheapest(list)
  const rank = { daily: 0, unlimited: 1, fixed: 2 } as const
  const offers = [...Map.groupBy(common.filter((p) => typeOf(p) === type), (p) => `${quotaKey(p)}-${p.days}`).values()].flatMap((list) => likely(list) ?? []).sort((a, b) => rank[a.data] - rank[b.data] || a.gb - b.gb)
  const shown = common.filter((p) => p.days === current.days && quotaKey(p) === quotaKey(current)).sort((a, b) => (a.tier && b.tier && a.tier !== "ultra" && b.tier !== "ultra" ? order[a.tier] - order[b.tier] : 0))
  const lowest = Math.min(...shown.map((p) => p.price))
  const units = unitsFor(current, trip.people)
  const textOf = (plan: DataPlan) => {
    const key = esimTierOf(plan)
    return {
      label: key ? t(`esim.${key}.label`) : null,
      name: plan.tier ? plan.tier.toUpperCase() : "SIM Card",
      size: key ? t(`esim.${key}.size`) : plan.data === "unlimited" ? t("fullSpeed") : size(plan.gb),
      unit: key ? t(`esim.${key}.unit`) : plan.data === "daily" ? t("fullSpeedDay") : plan.data === "fixed" ? t("forDays", { count: plan.days }) : t("allDay"),
      title: key ? t(`esim.${key}.title`) : t("anyApp"),
    }
  }
  const only = chosen && shown.length === 1 ? textOf(current) : null
  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        <div className="picker-head">
          <p ref={heading} tabIndex={-1} className="control text-lead outline-none">
            {t("pickData")}
          </p>
          {kinds.length > 1 ? (
            <Segmented<QuotaType>
              label={t("dataType")}
              value={type}
              onValueChange={(next) => {
                const list = common.filter((p) => typeOf(p) === next && p.tier === current.tier)
                const plan = nearest(list.length > 0 ? list : common.filter((p) => typeOf(p) === next), current.days)
                if (plan) onShow(plan.id)
              }}
              options={[
                { value: "unlimited", label: t("unlimited") },
                { value: "fixed", label: t("fixed") },
              ]}
            />
          ) : null}
        </div>
        <QuotaPicker label={t("dataLength")} plans={offers} current={current} chosen={chosen} onPick={onPick} />
      </div>
      <div className="grid gap-2">
        {compare ? (
          <div className="picker-head">
            <p className="control text-lead">{t("networksFor", { count: current.days })}</p>
            {compare}
          </div>
        ) : null}
        {only ? (
          <OnlyPlan
            name={only.name}
            title={only.size}
            note={only.unit}
            facts={[
              { text: tiktok(current, t).promise, icon: tiktok(current, t).icon },
              { text: only.title, icon: CheckIcon },
            ]}
            price={current.price}
            per={t("perUnitDays", { unit: productUnit[current.kind], count: current.days })}
          />
        ) : (
          <PlanPanels label={current.kind === "esim" ? t("esimTypes") : t("simPlans")} value={chosen ? current.id : null} onPick={onPick} count={shown.length}>
            {shown.map((plan) => {
              const text = textOf(plan)
              return (
                <PlanPanel
                  key={plan.id}
                  id={plan.id}
                  active={chosen && plan.id === current.id}
                  best={plan.tier === "max"}
                  label={shown.length > 1 && text.label ? (plan.tier !== "max" && plan.price === lowest ? t("cheapest") : text.label) : null}
                  name={text.name}
                  size={text.size}
                  unit={text.unit}
                  {...tiktok(plan, t)}
                  title={text.title}
                  price={plan.price}
                  per={t("forDays", { count: plan.days })}
                  total={units > 1 ? t("forUnits", { amount: rupiah(plan.price * units), units: countUnits(plan.kind, units) }) : null}
                />
              )
            })}
          </PlanPanels>
        )}
      </div>
      {local.length > 0 ? (
        <UltraDoor
          plans={local}
          onOpen={() => {
            const plan = nearest(local, current.days)
            if (plan) onUltra(plan.id)
          }}
        />
      ) : null}
    </div>
  )
}

interface PlanPickerProps {
  readonly slug: string
  readonly title?: ReactNode
  readonly start?: boolean
  readonly onPicked?: () => void
  readonly className?: string
}

export function PlanPicker({ slug, title, start = false, onPicked, className }: PlanPickerProps) {
  const t = useTranslations("plans")
  const [trip, setTrip] = useAtom(tripAtom)
  const own = plansFor(slug).filter((p) => p.kind === trip.product)
  const abroad = areaPlansFor(slug, trip.product)
  const plan = own.find((p) => p.id === trip.planId) ?? abroad.find((p) => p.id === trip.planId)
  const area = plan?.area
  const plans = area ? abroad.filter((p) => p.area === area) : own
  const fallback = suggestedPlan(plans, trip)
  const chosen = plan ?? (start ? fallback : undefined)

  const choose = (planId: string) => setTrip({ ...trip, planId })
  const onPick = (planId: string) => {
    choose(planId)
    onPicked?.()
  }
  const [moved, setMoved] = useState(false)
  const shown = plan ?? fallback
  if (!shown) return null
  const move = (planId: string) => {
    setMoved(true)
    choose(planId)
  }
  const common = plans.filter((p): p is DataPlan => p.kind !== "wifi" && p.tier !== "ultra")
  const back = () => {
    if (shown.kind === "wifi") return
    const same = common.filter((p) => p.days === shown.days)
    const next = cheapest(same.filter((p) => p.tier === "max")) ?? cheapest(same) ?? suggestedPlan(common, trip)
    if (next) move(next.id)
  }
  const local = shown.kind !== "wifi" && shown.tier === "ultra" && common.length > 0
  return (
    <div className={cn("@container", className)}>
      <div className="plan-head">
        {title}
        {local ? (
          <button type="button" onClick={back} className={textLinkClass("ultra-back text-small")}>
            <ArrowLeftIcon aria-hidden="true" className="size-4.5" strokeWidth={2} absoluteStrokeWidth />
            {t("back")}
          </button>
        ) : (
          <AreaCorner slug={slug} />
        )}
      </div>
      <div className="grid gap-5">
        <AreaBar slug={slug} />
        {shown.kind === "wifi" ? (
          <WifiPlans plans={plans.filter((p): p is WifiPlan => p.kind === "wifi")} chosen={chosen?.id ?? null} trip={trip} onPick={onPick} />
        ) : (
          <DataPlans key={area ?? slug} plans={plans.filter((p): p is DataPlan => p.kind !== "wifi")} current={shown} chosen={chosen !== undefined} trip={trip} moved={moved} onPick={onPick} onShow={choose} onUltra={move} />
        )}
      </div>
    </div>
  )
}
