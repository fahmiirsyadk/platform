import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Loading } from "@/components/list"
import { CatalogScreen } from "@/features/catalog/screen"
import { catalogSections, findCatalogSection } from "@/features/catalog/sections"

interface Props {
  readonly params: Promise<{ readonly bagian: string }>
}

export function generateStaticParams() {
  return catalogSections.map(({ id }) => ({ bagian: id }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const section = findCatalogSection((await params).bagian)
  return { title: section?.title ?? "Katalog" }
}

export default async function Page({ params }: Props) {
  const section = findCatalogSection((await params).bagian)
  if (!section) notFound()
  return (
    <Suspense fallback={<Loading />}>
      <CatalogScreen section={section.id} />
    </Suspense>
  )
}
