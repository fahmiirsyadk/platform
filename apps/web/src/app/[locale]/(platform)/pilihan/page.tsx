import type { SearchParams } from "@/features/booking/state"
import { HomeContent } from "@/features/home/home-page"

export default async function HomeChoicePage({ searchParams }: { readonly searchParams: Promise<SearchParams> }) {
  return <HomeContent params={await searchParams} />
}
