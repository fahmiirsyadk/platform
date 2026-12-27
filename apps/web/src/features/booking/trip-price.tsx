"use client"

import { type ProductKind, rentalDays } from "@rent/domain"
import { Stamp } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useLocal } from "@/i18n/local"
import { useAtomValue } from "@/lib/atoms"
import { useProductWords } from "@/lib/product"
import { tripAtom } from "./state"

export type Prices = Readonly<Record<ProductKind, number | undefined>>

function useRentalDays() {
  const { product, start, end } = useAtomValue(tripAtom)
  return product === "wifi" && start && end ? rentalDays(start, end) : null
}

export function TripFrom({ from }: { readonly from: Prices }) {
  const t = useTranslations("booking.price")
  const { priceText } = useProductWords()
  const { product } = useAtomValue(tripAtom)
  const price = from[product]
  return price === undefined ? t("ask") : t("from", { price: priceText(price, product) })
}

export function TripDaysNote() {
  const t = useTranslations("booking.price")
  const days = useRentalDays()
  return days ? <p className="mt-4 max-w-[44ch] text-lead">{t("daysNote", { count: days })}</p> : null
}

export function TripStamp({ from, className }: { readonly from: Prices; readonly className?: string }) {
  const t = useTranslations("booking.price")
  const { rupiah } = useLocal()
  const { product } = useAtomValue(tripAtom)
  const days = useRentalDays()
  const price = from[product]
  if (price === undefined) return null
  return (
    <Stamp {...(className ? { className } : {})}>
      <span className="text-caption leading-none font-medium text-ink/75">{days ? t("days", { count: days }) : t("start")}</span>
      {days ? (
        <span className="font-head-wide mt-0.5 block text-body leading-tight font-bold whitespace-nowrap">{rupiah(price * days)}</span>
      ) : (
        <span className="mt-0.5 flex items-baseline gap-0.5 whitespace-nowrap">
          <span className="font-head-wide text-body leading-tight font-bold">{rupiah(price)}</span>
          {product === "wifi" ? <span className="text-caption leading-none font-medium text-ink/75">{t("perDay")}</span> : null}
        </span>
      )}
    </Stamp>
  )
}
