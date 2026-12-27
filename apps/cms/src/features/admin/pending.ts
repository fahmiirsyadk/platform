import type { PendingMessage } from "@rent/domain"
import type { StatusTone } from "@rent/ui/dashboard"

export function pendingState({ state, attempts, sendAfter }: PendingMessage, now: number): { readonly tone: StatusTone; readonly text: string } {
  if (state === "failed") return { tone: "failed", text: "Gagal" }
  if (state === "sending") return { tone: "info", text: "Sedang dikirim" }
  if (attempts > 0) return { tone: "waiting", text: "Dicoba lagi" }
  return sendAfter > now ? { tone: "neutral", text: "Terjadwal" } : { tone: "info", text: "Antre" }
}
