"use client"

import { Ribbon } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useTimeNote } from "@/content/places"
import { type Prices } from "@/features/booking/trip-price"
import { tripAtom } from "@/features/booking/state"
import { useAtomValue } from "@/lib/atoms"
import { productShape, useProductWords } from "@/lib/product"
import { useClock } from "@/lib/use-clock"

export function ProductRibbon() {
  const { product } = useAtomValue(tripAtom)
  return <Ribbon key={product} tone="brand" shape={productShape[product]} run={0} className="-z-1" />
}

export const LocalTime = ({ zone }: { readonly zone: string }) => {
  const t = useTranslations("destination.head")
  const clock = useClock(zone)
  const timeNote = useTimeNote()
  return t("time", { clock, note: timeNote(zone) })
}

export function ProductFrom({ from }: { readonly from: Prices }) {
  const t = useTranslations("destination.head")
  const { productName, priceText } = useProductWords()
  const { product } = useAtomValue(tripAtom)
  const price = from[product]
  return price === undefined ? null : ` ${t("from", { product: productName[product], price: priceText(price, product) })}`
}
