import { type CouponProblem, couponLimit, couponProblem, vouchersFor } from "@rent/catalog"
import { Coupons } from "@rent/ui"
import { useTranslations } from "next-intl"
import { useLocal } from "@/i18n/local"
import { useProductWords } from "@/lib/product"
import { type Trip, couponsOf } from "./state"

interface CouponBoxProps {
  readonly trip: Trip
  readonly onChange: (codes: ReadonlyArray<string>) => void
}

export function CouponBox({ trip, onChange }: CouponBoxProps) {
  const t = useTranslations("booking.coupon")
  const { rupiah } = useLocal()
  const { productName, savingUpTo } = useProductWords()
  const reasons: Record<CouponProblem, string> = {
    unknown: t("unknown"),
    product: t("product", { product: productName[trip.product] }),
    used: t("used"),
    limit: t("limit", { count: couponLimit }),
  }
  return (
    <Coupons
      {...couponsOf(trip, rupiah, savingUpTo)}
      limit={couponLimit}
      onAdd={(code) => {
        const problem = couponProblem(code, trip.coupons, trip.product)
        if (problem) return reasons[problem]
        onChange(vouchersFor([...trip.coupons, code], trip.product).map((voucher) => voucher.code))
        return undefined
      }}
      onRemove={(code) => onChange(trip.coupons.filter((other) => other !== code))}
    />
  )
}
