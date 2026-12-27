import type { DeliveryMethod, OrderStatus, ProductKind, StaffAction } from "@rent/domain"

export interface Command {
  readonly action: StaffAction["action"]
  readonly label: string
  readonly to: ReadonlyArray<OrderStatus>
  readonly irreversible?: string
}

const prepare: Command = { action: "prepare", label: "Mulai siapkan", to: ["preparing"] }
const ship: Command = { action: "ship", label: "Tandai dikirim", to: ["shipped"] }
const ready: Command = { action: "ready", label: "Siap diambil", to: ["ready_for_pickup"] }
const receive: Command = { action: "receive", label: "Terima modem", to: ["received"] }
const rejectReturn: Command = {
  action: "reject_return",
  label: "Tolak pengembalian",
  to: ["overdue"],
  irreversible: "Pesanan kembali telat dan pelanggan harus mengirim ulang modemnya. Tidak bisa diurungkan.",
}
const inspect: Command = { action: "inspect", label: "Catat pemeriksaan", to: ["closed", "damaged_or_lost"] }
const settle: Command = { action: "inspect", label: "Selesaikan ganti rugi", to: ["closed"] }
const issueEsim: Command = { action: "issue_esim", label: "Terbitkan eSIM", to: ["issued"] }
const cancel: Command = {
  action: "cancel",
  label: "Batalkan pesanan",
  to: ["cancelled"],
  irreversible: "Pesanan dibatalkan dan uangnya kembali penuh. Tidak bisa diurungkan.",
}

export function commandsFor({ kind, status, delivery }: { readonly kind: ProductKind; readonly status: OrderStatus; readonly delivery: DeliveryMethod }): ReadonlyArray<Command> {
  const courier = delivery === "courier"
  const handover: Command = { action: "handover", label: "Sudah diserahkan", to: [kind === "wifi" ? "with_customer" : "closed"] }
  switch (status) {
    case "paid":
      return kind === "esim" ? [] : [prepare, cancel]
    case "preparing":
      return kind === "esim" ? [] : [courier ? ship : ready, cancel]
    case "ready_for_pickup":
      return kind === "wifi" || kind === "sim" ? [handover, cancel] : []
    case "shipped":
      return kind === "wifi" || kind === "sim" ? [handover] : []
    case "active":
    case "return_due":
    case "overdue":
      return kind === "wifi" ? [receive] : []
    case "return_in_transit":
      return kind === "wifi" ? [receive, rejectReturn] : []
    case "received":
      return kind === "wifi" ? [inspect] : []
    case "damaged_or_lost":
      return kind === "wifi" ? [settle] : []
    case "issue_failed":
      return kind === "esim" ? [issueEsim, cancel] : []
    default:
      return []
  }
}

export interface Input {
  readonly receipt: string
  readonly charge: number
  readonly note: string
}

export function payloadFor(action: StaffAction["action"], input: Input): StaffAction {
  switch (action) {
    case "ship":
      return { action, receipt: input.receipt.trim() }
    case "inspect":
      return { action, charge: input.charge, note: input.note.trim() }
    case "cancel":
      return { action, note: input.note.trim() }
    default:
      return { action }
  }
}

export const needsForm = (action: StaffAction["action"]): boolean => action === "ship" || action === "inspect" || action === "cancel"
