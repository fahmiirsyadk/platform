import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { type SearchParams, readTrip } from "@/features/booking/state"
import { Checkout } from "@/features/order/checkout"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("meta"))("checkout") })

export default async function CheckoutPage({ searchParams }: { readonly searchParams: Promise<SearchParams> }) {
  return <Checkout trip={readTrip(await searchParams)} />
}
