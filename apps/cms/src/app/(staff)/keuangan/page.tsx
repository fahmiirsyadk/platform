import type { Metadata } from "next"
import { Suspense } from "react"
import { Loading } from "@/components/list"
import { FinanceScreen } from "@/features/finance/screen"

export const metadata: Metadata = { title: "Keuangan" }

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <FinanceScreen />
    </Suspense>
  )
}
