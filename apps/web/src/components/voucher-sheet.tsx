"use client"

import { couponLimit, coupons } from "@rent/catalog"
import { Sheet, keyClass } from "@rent/ui"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"
import { VoucherTicket } from "./voucher-ticket"

export default function VoucherSheet({ open, onOpenChange }: { readonly open: boolean; readonly onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("chrome.voucher")
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("title")}
      footer={
        <Link href="/destinasi" onClick={() => onOpenChange(false)} className={keyClass("brand", "md", "w-full")}>
          {t("pickFirst")}
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <p className="text-small text-ink-soft">
          {t("intro", { count: couponLimit })}
        </p>
        <ul aria-label={t("list")} className="grid grid-cols-1 gap-3">
          {coupons.map((coupon) => (
            <li key={coupon.code}>
              <VoucherTicket coupon={coupon} />
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  )
}
