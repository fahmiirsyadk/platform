import type { Metadata } from "next"
import { Suspense } from "react"
import { Loading } from "@/components/list"
import { OperationsScreen } from "@/features/operations/screen"

export const metadata: Metadata = { title: "Operasional" }

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <OperationsScreen />
    </Suspense>
  )
}
