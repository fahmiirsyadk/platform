"use client"

import { askConsultant, coveredCount, findDestination, offerFor } from "@rent/catalog"
import type { ProductKind } from "@rent/domain"
import { Note, keyClass } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { KeyLink } from "@/components/key-link"
import { useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { useProductWords } from "@/lib/product"
import { tripAtom } from "./state"

export function NoPlan({ slug, product }: { readonly slug: string; readonly product: ProductKind }) {
  const t = useTranslations("booking.noPlan")
  const { say } = useLocal()
  const { productName, priceText } = useProductWords()
  const [trip, setTrip] = useAtom(tripAtom)
  const destination = findDestination(slug)
  if (!destination) return null
  const offer = offerFor(slug, product)
  const ask = askConsultant(t("ask", { product: productName[product], place: say(destination).name }))

  if (offer?.via) {
    return (
      <Note
        title={t("viaTitle", { name: say(offer.via).name, place: say(destination).name })}
        text={t("viaText", { product: productName[product], count: coveredCount(offer.via.slug, product), price: priceText(offer.from, product) })}
      >
        <KeyLink href={`/ke/${offer.via.slug}`} tone="brand" size="lg" className="group">
          {t("viaPick", { name: say(offer.via).name })}
          <ArrowRightIcon aria-hidden="true" className="size-5 transition-[translate] duration-250 ease-stop group-hover:translate-x-1" strokeWidth={2} absoluteStrokeWidth />
        </KeyLink>
        <a href={ask} className={keyClass("white", "lg")}>
          {t("askConsultant")}
        </a>
      </Note>
    )
  }

  if (!destination.products.includes(product)) {
    return (
      <Note title={t("unavailable", { product: productName[product], place: say(destination).name })} text={t("unavailableText")}>
        {destination.products.map((kind) => (
          <button key={kind} type="button" onClick={() => setTrip({ ...trip, destination: slug, product: kind, planId: null, end: kind === "wifi" ? trip.end : null })} className={keyClass("white", "lg")}>
            {t("see", { product: productName[kind] })}
          </button>
        ))}
      </Note>
    )
  }

  return (
    <Note title={t("viaConsultant", { product: productName[product], place: say(destination).name })} text={t("consultantText")}>
      <a href={ask} className={keyClass("brand", "lg")}>
        {t("askConsultant")}
      </a>
    </Note>
  )
}
