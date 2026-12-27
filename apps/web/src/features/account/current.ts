import type { Account } from "@rent/domain"
import { Option } from "effect"
import { AsyncResult } from "effect/reactivity"
import { localDigits } from "@/features/order/phone"
import { accountAtom } from "@/lib/api"
import { useAtomValue } from "@/lib/atoms"

export const useAccountStatus = (): Account | null | undefined => {
  const result = useAtomValue(accountAtom)
  return AsyncResult.isFailure(result) ? null : Option.getOrUndefined(AsyncResult.value(result))
}

export const useCurrentAccount = (): Account | null => useAccountStatus() ?? null

export function formatContact(contact: string, channel: Account["channel"]): string {
  if (channel === "email") return contact
  const local = contact.replace(/^62/, "")
  return `+62 ${local.replace(/(\d{3})(\d{4})(\d+)/, "$1 $2 $3")}`
}

export function accountLabel(account: Account): string {
  const first = account.customer?.name.trim().split(/\s+/)[0]
  if (first) return first
  if (account.channel === "email") return account.contact.split("@")[0] ?? account.contact
  return `0${account.contact.slice(2, 6)}…`
}

export function knownCustomer(account: Account | null): { readonly name: string; readonly email: string; readonly whatsapp: string } {
  const { name = "", email, whatsapp } = account?.customer ?? {}
  return {
    name,
    email: email ?? (account?.channel === "email" ? account.contact : ""),
    whatsapp: localDigits(whatsapp ?? (account?.channel === "whatsapp" ? account.contact : "")),
  }
}
