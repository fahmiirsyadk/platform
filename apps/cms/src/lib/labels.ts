import { booths, findDestination, office } from "@rent/catalog"
import { type AuditAction, type ContactChannel, type MessageTemplate, type Order, type OrderStatus, type Plan, type ProductKind, type RefundCause, type StaffRole, type SupportState, type SupportTopic, type UnitState, type WifiTier } from "@rent/domain"

export const statusLabel: Record<OrderStatus, string> = {
  awaiting_payment: "Menunggu bayar",
  paid: "Sudah dibayar",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
  preparing: "Disiapkan",
  shipped: "Dikirim",
  ready_for_pickup: "Siap diambil",
  with_customer: "Di pelanggan",
  active: "Aktif",
  return_due: "Jatuh tempo kembali",
  overdue: "Telat",
  return_in_transit: "Pengembalian dikirim",
  received: "Modem diterima",
  damaged_or_lost: "Rusak atau hilang",
  issued: "eSIM terbit",
  issue_failed: "eSIM gagal",
  closed: "Selesai",
}

export const allStatuses = Object.keys(statusLabel) as Array<OrderStatus>

const failed: ReadonlyArray<OrderStatus> = ["overdue", "issue_failed", "damaged_or_lost"]
const over: ReadonlyArray<OrderStatus> = ["closed", "expired", "cancelled"]
const waiting: ReadonlyArray<OrderStatus> = ["awaiting_payment", "paid", "return_due", "return_in_transit", "received"]

export const statusTone = (status: OrderStatus) => (failed.includes(status) ? "failed" : waiting.includes(status) ? "waiting" : over.includes(status) ? "neutral" : "info")

export const causeLabel: Record<RefundCause, string> = {
  cancelled: "Pesanan dibatalkan",
  late_payment: "Bayar terlambat",
  double_payment: "Bayar dua kali",
  deposit: "Deposit",
  guarantee: "Jaminan sewa",
  esim_failed: "eSIM gagal",
}

export const unitStateLabel: Record<UnitState, string> = {
  home: "Di gudang",
  out: "Keluar",
  repair: "Perbaikan",
  lost: "Hilang",
}

export const tierLabel: Record<WifiTier, string> = { savvy: "Savvy", plus: "Plus", ultra: "Ultra 5G" }

export const roleLabel: Record<StaffRole, string> = {
  admin: "Admin",
  operations: "Operasional",
  finance: "Keuangan",
  content: "Konten",
}

export const roleHint: Record<StaffRole, string> = {
  admin: "Semua layar, termasuk staf dan catatan",
  operations: "Pesanan, modem, dan serah terima",
  finance: "Penjualan, invoice, dan pengembalian uang",
  content: "Paket, harga, kupon, acara, dan foto",
}

export const auditLabel: Record<AuditAction, string> = {
  prepare: "Mulai siapkan",
  ship: "Tandai dikirim",
  ready: "Siap diambil",
  handover: "Serahkan",
  receive: "Terima modem",
  reject_return: "Tolak pengembalian",
  inspect: "Catat pemeriksaan",
  issue_esim: "Terbitkan eSIM",
  cancel: "Batalkan pesanan",
  refund_sent: "Catat transfer",
  add_unit: "Tambah modem",
  set_unit: "Ubah keadaan modem",
  add_catalog: "Tambah isi katalog",
  save_catalog: "Ubah isi katalog",
  add_media: "Unggah foto",
  resend_message: "Kirim ulang pesan",
  add_staff: "Tambah staf",
  save_staff: "Ubah staf",
  remove_staff: "Cabut akses staf",
  sign_in: "Masuk",
  answer_support: "Jawab laporan",
  close_support: "Tandai laporan selesai",
}

export const channelLabel: Record<ContactChannel, string> = { email: "Email", whatsapp: "WhatsApp" }

export const templateLabel: Record<MessageTemplate, string> = {
  order_created: "Pesanan dibuat",
  pay_soon: "Pengingat bayar",
  order_paid: "Pembayaran diterima",
  order_expired: "Pesanan kedaluwarsa",
  late_payment: "Pembayaran telat",
  esim_issued: "eSIM terbit",
  issue_failed: "eSIM gagal terbit",
  shipped: "Pesanan dikirim",
  ready_for_pickup: "Siap diambil",
  return_soon: "Pengingat kembali",
  return_due: "Jatuh tempo kembali",
  overdue: "Modem telat",
  return_received: "Modem diterima",
  damage_found: "Hasil pemeriksaan",
  account_needed: "Minta rekening",
  refund_sent: "Uang ditransfer",
  order_cancelled: "Pesanan dibatalkan",
  review: "Minta ulasan",
  support_answer: "Jawaban laporan",
  staff_refund_ready: "Untuk staf: siap ditransfer",
  staff_issue_failed: "Untuk staf: eSIM gagal",
  staff_unit_missing: "Untuk staf: modem kurang",
  staff_support: "Untuk staf: laporan pelanggan",
}

export const topicLabel: Record<SupportTopic, string> = {
  connection: "Internet tidak jalan",
  delivery: "Pengiriman atau pengambilan",
  return: "Pengembalian modem",
  money: "Pembayaran dan uang",
  other: "Lainnya",
}

export const supportLabel: Record<SupportState, string> = { waiting: "Menunggu jawaban", answered: "Sudah dijawab", closed: "Selesai" }

export const kindLabel: Record<ProductKind, string> = { wifi: "Pocket WiFi", esim: "eSIM", sim: "SIM Card" }

export function planLabel(plan: Plan): string {
  if (plan.kind === "wifi") return tierLabel[plan.tier]
  const size = plan.gb < 1 ? `${plan.gb * 1000} MB` : `${plan.gb} GB`
  const quota = plan.data === "unlimited" ? "tanpa batas" : `${size} ${plan.data === "daily" ? "per hari" : "total"}`
  return [plan.tier?.toUpperCase(), plan.operator, quota, plan.speedAfter && `FUP ${plan.speedAfter}`, `${plan.days} hari`].filter(Boolean).join(", ")
}

export const productLabel = (plan: Plan): string => (plan.kind === "wifi" ? `Pocket WiFi ${tierLabel[plan.tier]}` : plan.kind === "esim" ? "eSIM" : "SIM Card")

export const destinationName = (slug: string): string => findDestination(slug)?.name ?? slug

export const placeName = (delivery: Order["delivery"]): string =>
  delivery.method === "booth" ? (booths.find((b) => b.id === delivery.boothId)?.name ?? delivery.boothId) : office.name

const clock = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })
export const formatClock = (at: number): string => clock.format(new Date(at))
