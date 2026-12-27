import { destinations } from "@rent/catalog"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { DestinationsCatalog } from "@/features/destination/destinations-catalog"
import { DestinationsHero } from "@/features/destination/destinations-hero"
import { loadCatalog } from "@/lib/catalog"

export async function generateMetadata(): Promise<Metadata> {
  const [t] = await Promise.all([getTranslations("meta.places"), loadCatalog()])
  return { title: t("title"), description: t("description", { count: destinations.length }) }
}

export default async function DestinationsPage() {
  await loadCatalog()
  return (
    <>
      <DestinationsHero />
      <DestinationsCatalog />
    </>
  )
}
