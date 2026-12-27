import type { Metadata } from "next"
import { UnitsScreen } from "@/features/units/screen"

export const metadata: Metadata = { title: "Modem" }

export default function Page() {
  return <UnitsScreen />
}
