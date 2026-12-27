import { findDestination, startingPrice } from "@rent/catalog"
import type { Language } from "@rent/domain"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { type SearchParams, readTrip } from "@/features/booking/state"
import { TripSeed } from "@/features/booking/trip-seed"
import { localFor } from "@/i18n/local"
import { loadCatalog } from "@/lib/catalog"
import { DestinationHead } from "./destination-head"
import { DestinationView } from "./destination-view"
import { OtherDestinations } from "./other-destinations"

export interface DestinationProps {
  readonly params: Promise<{ slug: string; locale: Language }>
}

export async function destinationMetadata({ params }: DestinationProps): Promise<Metadata> {
  const [{ slug, locale }, t] = await Promise.all([params, getTranslations("meta.place"), loadCatalog()])
  const { rupiah, say } = localFor(locale)
  const destination = findDestination(slug)
  if (!destination) return {}
  const place = say(destination).name
  const from = startingPrice(slug, "wifi")
  return {
    title: t("title", { place }),
    description: t("description", { place, from: from ? rupiah(from) : "none" }),
  }
}

export async function DestinationPage({ slug, choice = {} }: { readonly slug: string; readonly choice?: SearchParams }) {
  await loadCatalog()
  const destination = findDestination(slug)
  if (!destination) notFound()
  const { produk, paket } = choice
  return (
    <div className="pb-16">
      <TripSeed trip={readTrip({ produk, paket, tujuan: slug })} />
      <DestinationHead destination={destination} />
      <DestinationView key={slug} slug={slug} />
      <OtherDestinations slug={slug} />
    </div>
  )
}
