import type { Order, RefundState } from "@rent/domain"
import { formatDate, rupiah } from "@rent/ui"
import type { Detail, HistoryItem } from "@rent/ui/dashboard"
import { causeLabel, destinationName, formatClock, placeName, statusLabel, statusTone } from "../../lib/labels.ts"

const lineLabel: Record<Order["quote"]["lines"][number]["code"], string> = {
  rental: "Sewa",
  plan: "Paket",
  delivery: "Pengiriman",
  discount: "Potongan",
  deposit: "Deposit",
}

const refundLabel: Record<RefundState, string> = {
  needs_account: "Menunggu rekening pelanggan",
  ready: "Menunggu transfer",
  sent: "Sudah ditransfer",
}

const depositLabel = { held: "Ditahan", refunding: "Sedang dikembalikan", refunded: "Sudah dikembalikan", forfeited: "Hangus" } as const

export function deliveryText(order: Order): string {
  const { delivery } = order
  if (delivery.method === "courier") {
    const a = delivery.address
    return `${a.name}, ${a.phone}. ${a.street}, ${a.village}, ${a.district}, ${a.city}, ${a.province} ${a.postal}${a.note ? `. Catatan: ${a.note}` : ""}`
  }
  if (delivery.method === "email") return "Lewat email"
  return `Ambil di ${placeName(delivery)}${delivery.date ? `, ${formatDate(delivery.date, "long")}` : ""}${delivery.time ? ` pukul ${delivery.time.replace(":", ".")}` : ""}`
}

export function dataOf(order: Order): ReadonlyArray<Detail> {
  const { customer, selection, plan, returnProof, shipment, esims, language } = order
  const period = selection.start
    ? `${formatDate(selection.start, "long")}${selection.end ? ` sampai ${formatDate(selection.end, "long")} (${order.quote.days} hari)` : ""}`
    : null
  return [
    { label: "Pelanggan", value: customer.name },
    { label: "Email", value: customer.email },
    { label: "WhatsApp", value: customer.whatsapp },
    ...(language === "en" ? [{ label: "Bahasa", value: "Inggris, balas dalam bahasa Inggris" }] : []),
    { label: "Tujuan", value: destinationName(selection.destination) },
    ...(period ? [{ label: "Tanggal", value: period }] : []),
    { label: plan.kind === "wifi" ? "Jumlah modem" : "Jumlah paket", value: String(selection.quantity) },
    { label: "Pengiriman", value: deliveryText(order) },
    ...(returnProof
      ? [{ label: "Bukti kembali", value: `${returnProof.receipt || "Diserahkan langsung"}, ${formatDate(returnProof.date, "long")}` }]
      : []),
    ...(shipment ? [{ label: "Resi kirim", value: shipment }] : []),
    ...esims.map((value, at) => ({ label: esims.length === 1 ? "Kode eSIM" : `Kode eSIM ${at + 1}`, value })),
  ]
}

export function moneyOf(order: Order): ReadonlyArray<Detail> {
  return [
    ...order.quote.lines.map((line) => ({ label: lineLabel[line.code], value: rupiah(line.amount) })),
    { label: "Total", value: rupiah(order.quote.total), total: true },
  ]
}

export function invoiceNoteOf(order: Order): string | undefined {
  return order.invoice ? `Invoice ${order.invoice}` : undefined
}

export function refundsOf(order: Order): ReadonlyArray<Detail> | null {
  const { deposit, refund, refunds, plan } = order
  if (plan.kind === "esim" && !deposit && !refund && refunds.length === 0) return null
  return [
    { label: "Rekening", value: refund ? `${refund.bank} ${refund.number}, ${refund.owner}` : "Belum diisi pelanggan" },
    ...(deposit
      ? [
          {
            label: "Deposit",
            value: `${rupiah(deposit.amount)}, ${depositLabel[deposit.state]}${deposit.charge > 0 ? `, ganti rugi ${rupiah(deposit.charge)}` : ""}${deposit.fee > 0 ? `, denda telat ${rupiah(deposit.fee)}` : ""}`,
          },
        ]
      : []),
    ...refunds.map((item) => ({ label: item.cause === "deposit" ? "Deposit kembali" : causeLabel[item.cause], value: `${rupiah(item.amount)}, ${refundLabel[item.state]}` })),
  ]
}

export function historyOf(order: Order): ReadonlyArray<HistoryItem> {
  const last = order.events.length - 1
  return order.events
    .map((event, index): HistoryItem => {
      const tone = statusTone(event.status)
      return { id: `event-${index}`, title: statusLabel[event.status], time: formatClock(event.at), tone: index === last || tone === "failed" ? tone : "neutral" }
    })
    .reverse()
}
