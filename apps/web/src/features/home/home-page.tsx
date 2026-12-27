import { type SearchParams, readTrip } from "@/features/booking/state"
import { Assurances } from "@/features/home/assurances"
import { Directory } from "@/features/home/directory"
import { Fulfillment } from "@/features/home/fulfillment"
import { Help } from "@/features/home/help"
import { Hero } from "@/features/home/hero"
import { Journey } from "@/features/home/journey"
import { Popular } from "@/features/home/popular"
import { Products } from "@/features/home/products"
import { Ultra5gSpotlight } from "@/features/home/ultra-5g"
import { loadCatalog } from "@/lib/catalog"

export async function HomeContent({ params = {} }: { readonly params?: SearchParams }) {
  await loadCatalog()
  return (
    <>
      <Hero initial={readTrip(params)} seeded={"produk" in params || "tujuan" in params}>
        <Assurances />
      </Hero>
      <Popular />
      <Products />
      <Ultra5gSpotlight />
      <Journey />
      <Directory />
      <Fulfillment />
      <Help />
    </>
  )
}
