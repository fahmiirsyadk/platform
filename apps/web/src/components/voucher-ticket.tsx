"use client"

import type { Coupon } from "@rent/domain"
import { Button, toast } from "@rent/ui"
import { CheckIcon, CopyIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useLocal } from "@/i18n/local"
import { copyCode } from "@/lib/copy-code"
import { useProductWords } from "@/lib/product"

export function VoucherTicket({ coupon }: { readonly coupon: Coupon }) {
  const t = useTranslations("chrome.voucher")
  const { rupiah } = useLocal()
  const { productName } = useProductWords()
  const [copied, setCopied] = useState(false)
  const Icon = copied ? CheckIcon : CopyIcon
  const caps = (Object.entries(coupon.maxDiscount) as ReadonlyArray<readonly [keyof typeof productName, number]>).map(([kind, max]) => t("cap", { product: productName[kind], amount: rupiah(max) }))

  async function copy() {
    await copyCode(coupon.code)
    setCopied(true)
    toast(t("copiedCode", { code: coupon.code }))
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="voucher-ticket flex items-stretch text-ink [--voucher-stub:64px] sm:[--voucher-stub:98px]">
      <div className="min-w-0 flex-1 py-4 pr-3 pl-5 max-[359px]:pr-1 max-[359px]:pl-3.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-head-wide text-small font-bold text-ink">{coupon.code}</span>
          <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-caption font-semibold text-white">{coupon.percent}%</span>
        </div>
        <p className="tnum mt-1.5 flex flex-wrap gap-x-3 text-caption text-ink/80">
          {caps.map((cap) => (
            <span key={cap} className="whitespace-nowrap">
              {cap}
            </span>
          ))}
        </p>
      </div>
      <div className="flex w-(--voucher-stub) shrink-0 items-center justify-center p-2.5">
        <Button tone="white" size="sm" aria-label={copied ? t("copiedCode", { code: coupon.code }) : t("copyCode", { code: coupon.code })} onClick={() => void copy()} className="min-h-11! px-3! text-caption! max-sm:size-11 max-sm:px-0!">
          <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} absoluteStrokeWidth />
          <span className="max-sm:hidden">{copied ? t("copied") : t("copy")}</span>
        </Button>
      </div>
    </div>
  )
}
