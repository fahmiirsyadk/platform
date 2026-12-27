import type { Metadata } from "next"
import { Suspense } from "react"
import { Loading } from "@/components/list"
import { AuditScreen } from "@/features/admin/audit-screen"

export const metadata: Metadata = { title: "Catatan" }

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <AuditScreen />
    </Suspense>
  )
}
