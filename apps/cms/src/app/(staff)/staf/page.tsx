import type { Metadata } from "next"
import { TeamScreen } from "@/features/admin/team-screen"

export const metadata: Metadata = { title: "Staf" }

export default function Page() {
  return <TeamScreen />
}
