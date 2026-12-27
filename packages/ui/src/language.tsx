"use client"

import { createContext, useContext } from "react"
import type { UiLanguageCode } from "./money.tsx"

const id = {
  close: "Tutup",
  wait: "Tunggu sebentar",
  slide: "Geser",
  stepBack: "Kembali",
  findIn: (label: string) => `Cari ${label.toLowerCase()}`,
  dayParts: { dawn: "Dini hari", morning: "Pagi", noon: "Siang", evening: "Malam" },
  previousMonth: "Bulan sebelumnya",
  nextMonth: "Bulan berikutnya",
  back: "Geser ke kiri",
  forward: "Geser ke kanan",
  included: "Sudah termasuk",
  toKnow: "Perlu diketahui",
  notFound: "Tidak ketemu",
  tryAnother: "Tidak ketemu. Coba kata lain.",
  results: (count: number) => `${count} pilihan`,
  openList: (label: string) => `Buka daftar ${label}`,
  less: (unit: string) => `Kurangi satu ${unit}`,
  more: (unit: string) => `Tambah satu ${unit}`,
  people: (_count: number) => "orang",
  coupon: "Kupon",
  couponCode: "Kode kupon",
  couponAsk: "Punya kode kupon?",
  couponMore: "Tambah kupon lain",
  couponUse: "Pakai",
  couponUseCode: "Pakai kode kupon",
  couponOn: (code: string) => `Kupon ${code} terpasang`,
  couponOff: (code: string) => `Kupon ${code} dilepas`,
  couponRemove: (code: string) => `Lepas kupon ${code}`,
  couponOffer: (code: string, saving: string) => `Pakai kupon ${code}, hemat ${saving}`,
  save: (saving: string) => `Hemat ${saving}`,
  couponLimit: (limit: number) => `Sudah ${limit} kupon, paling banyak segitu untuk satu pesanan.`,
}

const en: typeof id = {
  close: "Close",
  wait: "One moment",
  slide: "Slide",
  stepBack: "Back",
  findIn: (label) => `Search ${label.toLowerCase()}`,
  dayParts: { dawn: "Night", morning: "Morning", noon: "Afternoon", evening: "Evening" },
  previousMonth: "Previous month",
  nextMonth: "Next month",
  back: "Scroll left",
  forward: "Scroll right",
  included: "Included",
  toKnow: "Good to know",
  notFound: "No results",
  tryAnother: "No results. Try another word.",
  results: (count) => `${count} ${count === 1 ? "option" : "options"}`,
  openList: (label) => `Open the ${label} list`,
  less: () => "Fewer",
  more: () => "More",
  people: (count) => (count === 1 ? "person" : "people"),
  coupon: "Coupons",
  couponCode: "Coupon code",
  couponAsk: "Have a coupon code?",
  couponMore: "Add another coupon",
  couponUse: "Apply",
  couponUseCode: "Apply coupon code",
  couponOn: (code) => `Coupon ${code} applied`,
  couponOff: (code) => `Coupon ${code} removed`,
  couponRemove: (code) => `Remove coupon ${code}`,
  couponOffer: (code, saving) => `Apply coupon ${code}, save ${saving}`,
  save: (saving) => `Save ${saving}`,
  couponLimit: (limit) => `That's ${limit} coupons, the most for one order.`,
}

const words = { id, en }

const Language = createContext<UiLanguageCode>("id")

export const UiLanguage = Language.Provider

export const useUiLanguage = (): UiLanguageCode => useContext(Language)

export const useUiWords = (): typeof id => words[useUiLanguage()]
