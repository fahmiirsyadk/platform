import { CatalogInvalid, MediaRefused, TeamRefused, mediaRules } from "@rent/domain"
import { Cause, Exit } from "effect"

export const failureOf = (exit: Exit.Exit<unknown, unknown>): unknown => (Exit.isFailure(exit) ? exit.cause.reasons.find(Cause.isFailReason)?.error : undefined)

const refusals: Record<TeamRefused["reason"], string> = {
  exists: "Alamat ini sudah terdaftar sebagai staf",
  missing: "Orang ini sudah bukan staf. Muat ulang daftarnya",
  last_admin: "Harus ada paling sedikit satu admin. Jadikan orang lain admin dulu",
}

export const notPhoto = "Berkasnya bukan foto JPG, PNG, atau WebP"

export function messageOf(error: unknown): string {
  if (error instanceof CatalogInvalid) return error.reason
  if (error instanceof MediaRefused) return error.reason === "type" ? notPhoto : `Fotonya lebih besar dari ${mediaRules.maxBytes / 1_000_000} MB`
  if (error instanceof TeamRefused) return refusals[error.reason]
  const tag = typeof error === "object" && error !== null && "_tag" in error ? error._tag : undefined
  switch (tag) {
    case "InvalidTransition":
      return "Statusnya sudah berubah, muat ulang"
    case "UnitNotHome":
      return "Modemnya belum ada di gudang dan tidak ada gantinya"
    case "RefundNotFound":
      return "Sudah dicatat oleh orang lain"
    case "SupportMoved":
      return "Percakapannya baru berubah. Baca yang terbaru di atas, lalu kirim lagi"
    case "MessageNotFailed":
      return "Pesannya sudah diantrekan lagi atau sudah terkirim"
    case "ContactInvalid":
      return "Isi email atau nomor WhatsApp yang benar"
    case "OrderNotFound":
      return "Pesanannya tidak ketemu"
    case "NotStaff":
      return "Akun ini tidak punya izin untuk itu"
    default:
      return "Belum bisa dilakukan sekarang. Coba lagi sebentar."
  }
}
