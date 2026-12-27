import type { Metadata } from "next"
import { TodayScreen } from "@/features/today/screen"

export const metadata: Metadata = { title: "Hari ini" }

export default function Page() {
  return <TodayScreen />
}
