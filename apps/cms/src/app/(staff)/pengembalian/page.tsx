import type { Metadata } from "next"
import { RefundsScreen } from "@/features/finance/refunds-screen"

export const metadata: Metadata = { title: "Pengembalian uang" }

export default function Page() {
  return <RefundsScreen />
}
