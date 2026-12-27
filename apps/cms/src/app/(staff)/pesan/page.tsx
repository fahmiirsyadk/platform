import type { Metadata } from "next"
import { MessagesScreen } from "@/features/admin/messages-screen"

export const metadata: Metadata = { title: "Pesan keluar" }

export default function Page() {
  return <MessagesScreen />
}
