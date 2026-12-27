import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { OrderView } from "@/features/order/order-view"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("meta"))("order"), robots: { index: false } })

export default async function OrderPage({ params }: { readonly params: Promise<{ code: string }> }) {
  return <OrderView code={(await params).code} />
}
