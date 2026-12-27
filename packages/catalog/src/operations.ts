import type { Booth, Coupon, ProductKind, Shop, Voucher } from "@rent/domain"
import { onCatalog } from "./state.ts"

export let booths: ReadonlyArray<Booth> = []
export let coupons: ReadonlyArray<Coupon> = []
export let office: Shop["office"] = { name: "", address: "", hours: "" }
export let links: { readonly whatsapp: string; readonly maps: string } = { whatsapp: "", maps: "" }
export let courierWorkingDays = 0

onCatalog((data) => {
  booths = data.booths
  coupons = data.coupons
  office = data.shop.office
  links = { whatsapp: data.shop.whatsapp, maps: data.shop.maps }
  courierWorkingDays = data.shop.courierWorkingDays
})

export const askConsultant = (message: string): string => `${links.whatsapp}?text=${encodeURIComponent(message)}`

export const couponLimit = 3

export type CouponProblem = "unknown" | "product" | "used" | "limit"

const normal = (code: string) => code.trim().toUpperCase()

export function findVoucher(code: string, kind: ProductKind): Voucher | undefined {
  const coupon = coupons.find((c) => c.code === normal(code))
  const maxDiscount = coupon?.maxDiscount[kind]
  return coupon && maxDiscount ? { code: coupon.code, percent: coupon.percent, maxDiscount } : undefined
}

export function couponProblem(code: string, applied: ReadonlyArray<string>, kind: ProductKind): CouponProblem | undefined {
  if (!coupons.some((c) => c.code === normal(code))) return "unknown"
  if (!findVoucher(code, kind)) return "product"
  const active = vouchersFor(applied, kind)
  if (active.some((v) => v.code === normal(code))) return "used"
  return active.length >= couponLimit ? "limit" : undefined
}

export const vouchersFor = (codes: ReadonlyArray<string>, kind: ProductKind): ReadonlyArray<Voucher> =>
  [...new Set(codes.map(normal))].flatMap((code) => findVoucher(code, kind) ?? []).slice(0, couponLimit)

export const nextCoupon = (applied: ReadonlyArray<string>, kind: ProductKind): Voucher | undefined =>
  coupons.flatMap((c) => findVoucher(c.code, kind) ?? []).find((v) => !applied.includes(v.code))
