import type { Metadata } from "next"
import { OrderScreen } from "@/features/orders/order-screen"

export async function generateMetadata({ params }: PageProps<"/pesanan/[code]">): Promise<Metadata> {
  return { title: (await params).code }
}

export default async function Page({ params }: PageProps<"/pesanan/[code]">) {
  return <OrderScreen code={(await params).code} />
}
