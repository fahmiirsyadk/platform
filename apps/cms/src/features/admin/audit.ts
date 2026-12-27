import { type AuditEntry, CatalogEntry, ContactChannel, MessageTemplate, StaffRole, UnitState } from "@rent/domain"
import { rupiah } from "@rent/ui"
import { Option, Schema } from "effect"
import { channelLabel, destinationName, roleLabel, templateLabel, unitStateLabel } from "../../lib/labels.ts"
import { kinds, nameOf } from "../catalog/form.ts"

const isRole = Schema.is(StaffRole)
const isState = Schema.is(UnitState)
const isTemplate = Schema.is(MessageTemplate)
const isChannel = Schema.is(ContactChannel)
const readCatalog = Schema.decodeUnknownOption(CatalogEntry)

const read = (detail: unknown, key: string): unknown => (typeof detail === "object" && detail !== null ? Reflect.get(detail, key) : undefined)
const textIn = (detail: unknown, key: string): string => {
  const value = read(detail, key)
  return typeof value === "string" ? value.trim() : ""
}
const moneyIn = (detail: unknown, key: string): string => {
  const value = read(detail, key)
  return typeof value === "number" && value > 0 ? rupiah(value) : ""
}
const roleIn = (detail: unknown, key: string): string => {
  const value = read(detail, key)
  return isRole(value) ? roleLabel[value] : ""
}

const joined = (...parts: ReadonlyArray<string>) => parts.filter(Boolean).join(", ")

export const orderOf = ({ target }: AuditEntry): string | null => (target.startsWith("RR-") ? target : null)

export function targetOf({ action, target, detail }: AuditEntry): string {
  switch (action) {
    case "sign_in":
      return ""
    case "refund_sent":
    case "add_media":
      return ""
    case "add_staff":
    case "save_staff":
    case "remove_staff":
      return textIn(detail, "name") || target
    case "add_catalog":
    case "save_catalog":
      return Option.match(readCatalog(detail), { onNone: () => target, onSome: ({ item }) => nameOf(item) })
    default:
      return target
  }
}

export function noteOf({ action, detail }: AuditEntry): string {
  switch (action) {
    case "ship":
      return textIn(detail, "receipt") && `Resi ${textIn(detail, "receipt")}`
    case "inspect":
      return joined(moneyIn(detail, "charge") && `Ganti rugi ${moneyIn(detail, "charge")}`, textIn(detail, "note"))
    case "cancel":
      return textIn(detail, "note")
    case "answer_support":
      return textIn(detail, "text")
    case "refund_sent":
      return joined(moneyIn(detail, "amount"), textIn(detail, "proof") && `bukti ${textIn(detail, "proof")}`)
    case "add_media": {
      const size = read(detail, "size")
      return typeof size === "number" ? `${Math.ceil(size / 1000)} KB` : ""
    }
    case "set_unit": {
      const state = read(detail, "state")
      return isState(state) ? unitStateLabel[state] : ""
    }
    case "resend_message": {
      const [template, channel] = [read(detail, "template"), read(detail, "channel")]
      return isTemplate(template) && isChannel(channel) ? `${templateLabel[template]}, ${channelLabel[channel]}` : ""
    }
    case "add_catalog":
    case "save_catalog":
      return Option.match(readCatalog(detail), {
        onNone: () => "",
        onSome: ({ item, active }) =>
          joined(kinds.find(({ kind }) => kind === item.kind)?.title ?? "", item.kind === "plan" && item.body.at ? destinationName(item.body.at) : "", active ? "" : "tidak dijual"),
      })
    case "add_staff":
    case "remove_staff":
      return roleIn(detail, "role")
    case "save_staff": {
      const [before, now] = [roleIn(detail, "before"), roleIn(detail, "role")]
      return before && before !== now ? `${before} menjadi ${now}` : now
    }
    default:
      return ""
  }
}
