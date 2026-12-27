import { useTransition } from "react"
import { useRouter } from "@/i18n/navigation"

export function useGo() {
  const router = useRouter()
  const [going, start] = useTransition()
  const go = (...to: Parameters<typeof router.push>) => start(() => router.push(...to))
  return { router, going, go }
}
