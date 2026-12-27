"use client"

import type { Cover } from "@rent/catalog"
import type { ProductKind } from "@rent/domain"
import { Sheet } from "@rent/ui"
import { useTranslations } from "next-intl"
import { usePathname, useRouter } from "@/i18n/navigation"
import { useState } from "react"
import { suggestedPlan, tripAtom } from "@/features/booking/state"
import { useAtom } from "@/lib/atoms"
import { ProductChoice, usePlacesText } from "./product-choice"
import { TripSearch } from "./trip-search"

export function useChooseProduct(after?: () => void) {
  const [trip, setTrip] = useAtom(tripAtom)
  const router = useRouter()
  const path = usePathname()
  return (kind: ProductKind, cover: Cover) => {
    const next = { ...trip, product: kind, destination: cover.slug, end: kind === "wifi" ? trip.end : null, planId: null }
    setTrip({ ...next, planId: cover.plans.length > 0 ? (suggestedPlan(cover.plans, next)?.id ?? null) : null })
    after?.()
    if (path === `/ke/${cover.slug}`) document.getElementById("pesan")?.scrollIntoView({ behavior: "smooth", block: "start" })
    else router.push(`/ke/${cover.slug}`)
  }
}

interface TripFinderProps {
  readonly action?: "sun" | "brand"
}

export function TripFinder({ action = "brand" }: TripFinderProps) {
  const t = useTranslations("search.tripFinder")
  const placesText = usePlacesText()
  const [slugs, setSlugs] = useState<ReadonlyArray<string>>([])
  const [choosing, setChoosing] = useState(false)
  const choose = useChooseProduct(() => setChoosing(false))
  return (
    <>
      <TripSearch value={slugs} onValueChange={setSlugs} onSearch={(next) => { setSlugs(next); setChoosing(true) }} action={action} />
      <Sheet open={choosing} onOpenChange={setChoosing} title={t("howOnline")} description={placesText(slugs)} wide>
        <ProductChoice slugs={slugs} onChoose={choose} />
      </Sheet>
    </>
  )
}
