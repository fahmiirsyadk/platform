import { pricedSlugs } from "@rent/catalog"
import { DestinationPage, type DestinationProps, destinationMetadata } from "@/features/destination/destination-page"
import { loadCatalog } from "@/lib/catalog"

export async function generateStaticParams() {
  await loadCatalog()
  return pricedSlugs.map((slug) => ({ slug }))
}

export const generateMetadata = destinationMetadata

export default async function Page({ params }: DestinationProps) {
  return <DestinationPage slug={(await params).slug} />
}
