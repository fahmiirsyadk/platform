import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { InvoiceView } from "@/features/order/invoice-view"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("meta"))("invoice"), robots: { index: false } })

export default async function InvoicePage({ params }: { readonly params: Promise<{ code: string }> }) {
  return <InvoiceView code={(await params).code} />
}
