import type { Cause } from "effect"
import { Failed } from "@/components/list"
import { errorOf } from "@/lib/api"

export function AdminFailed({ cause, onRetry, what, who = "admin" }: { readonly who?: string; readonly cause: Cause.Cause<unknown>; readonly onRetry: () => void; readonly what: string }) {
  const error = errorOf(cause)
  const refused = typeof error === "object" && error !== null && "_tag" in error && error._tag === "NotStaff"
  return refused ? <p className="text-ink-soft">Layar ini hanya untuk {who}.</p> : <Failed onRetry={onRetry} what={what} />
}
