import type { Metadata } from "next"
import { Suspense } from "react"
import { Loading } from "@/components/list"
import { OrdersScreen } from "@/features/orders/list-screen"

export const metadata: Metadata = { title: "Pesanan" }

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <OrdersScreen />
    </Suspense>
  )
}
