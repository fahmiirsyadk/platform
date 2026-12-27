import { findArea } from "@rent/catalog"
import type { Plan, ProductKind } from "@rent/domain"
import type { RibbonShape, RibbonTone } from "@rent/ui"
import { useTranslations } from "next-intl"
import { type Translate, perLanguage, useLocal } from "@/i18n/local"

export const productShape: Record<ProductKind, RibbonShape> = { wifi: "belok", esim: "susur", sim: "putar" }

export const toneFor = (chosen: boolean): RibbonTone => (chosen ? "brand" : "paper")

export const productKinds: ReadonlyArray<ProductKind> = ["wifi", "esim", "sim"]

export const tierName = { savvy: "Savvy", plus: "Plus", ultra: "Ultra 5G" } as const

const wordsIn = perLanguage((t: Translate<"words.product">, { rupiah, say }) => {
  const each = <A>(of: (kind: ProductKind) => A): Record<ProductKind, A> => ({ wifi: of("wifi"), esim: of("esim"), sim: of("sim") })
  const areaName = (kind: ProductKind, id: string | undefined): string | undefined => {
    const area = id ? findArea(kind, id) : undefined
    return area && say(area).name
  }
  return {
    productName: each((kind) => t(`name.${kind}`)),
    productAction: each((kind) => t(`action.${kind}`)),
    productUnit: each((kind) => t(`unit.${kind}`)),
    productReason: each((kind) => ({ who: t(`reason.${kind}.who`), facts: [t(`reason.${kind}.first`), t(`reason.${kind}.second`)] as const })),
    productFor: (kind: ProductKind, place: string): string => t("titled", { product: t(`name.${kind}`), place }),
    countUnits: (kind: ProductKind, count: number): string => t(`units.${kind}`, { count }),
    priceText: (from: number, kind: ProductKind): string => (kind === "wifi" ? t("perDay", { price: rupiah(from) }) : rupiah(from)),
    savingUpTo: (amount: number): string => t("savingUpTo", { amount: rupiah(amount) }),
    planLabel: (plan: Plan): string => {
      const area = areaName(plan.kind, plan.area)
      if (plan.kind === "wifi") return area ? `${tierName[plan.tier]}, ${area}` : tierName[plan.tier]
      const network = plan.operator ? ` ${plan.operator}` : ""
      const tier = `${area ? `${area}, ` : ""}${plan.tier ? `${plan.tier.toUpperCase()}${network}, ` : ""}`
      const { days, speedAfter } = plan
      if (plan.data === "unlimited") return `${tier}${speedAfter ? t("plan.fup", { days, speed: speedAfter }) : t("plan.unlimited", { days })}`
      const size = plan.gb < 1 ? `${plan.gb * 1000} MB` : `${plan.gb} GB`
      return `${tier}${t(plan.data === "daily" ? "plan.daily" : "plan.total", { size, days })}`
    },
  }
})

export type ProductWords = ReturnType<typeof wordsIn>

export const useProductWords = (): ProductWords => wordsIn(useTranslations("words.product"), useLocal())
