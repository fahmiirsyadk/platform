import type { Metadata } from "next"
import { SupportScreen } from "@/features/support/screen"

export const metadata: Metadata = { title: "Bantuan" }

export default function Page() {
  return <SupportScreen />
}
