"use client"

import { coupons, links } from "@rent/catalog"
import { toast } from "@rent/ui"
import { Atom } from "effect/reactivity"
import { ArrowRightIcon, CheckIcon, CopyIcon, MessageCircleIcon, XIcon } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { useTranslations } from "next-intl"
import dynamic from "next/dynamic"
import { useEffect, useState } from "react"
import { useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { inBar, savingOf } from "@/lib/campaign"
import { copyCode } from "@/lib/copy-code"
import { useHydrated } from "@/lib/use-hydrated"
import { useOpened } from "@/lib/use-opened"
import { LanguageLink } from "./language-link"
import { ProductGlyph } from "./product-object"

const ROTATE_MS = 4500

export const voucherOpenAtom = Atom.make(false)

const loadVouchers = () => import("./voucher-sheet")
const VoucherSheet = dynamic(loadVouchers, { ssr: false })

const maxFor = (kind: "wifi" | "esim") => Math.max(...coupons.map((c) => c.maxDiscount[kind] ?? 0))

export function TopBar() {
  const t = useTranslations("chrome.topBar")
  const tv = useTranslations("chrome.voucher")
  const { rupiah, say } = useLocal()
  const [voucherOpen, setVoucherOpen] = useAtom(voucherOpenAtom)
  const voucherOpened = useOpened(voucherOpen)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showAnnouncement, setShowAnnouncement] = useState(true)

  const reduced = useReducedMotion() ?? false
  const calm = useHydrated() && reduced

  useEffect(() => {
    if (calm || paused || coupons.length <= 1) return
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % coupons.length)
    }, ROTATE_MS)
    return () => clearInterval(timer)
  }, [calm, paused])

  const active = coupons[index] ?? coupons[0]
  const maxWifi = maxFor("wifi")
  const maxEsim = maxFor("esim")
  const campaign = inBar()
  const shown = campaign ? say(campaign) : undefined
  const saving = campaign ? savingOf(campaign) : 0

  async function handleQuickCopy() {
    if (!active) return
    await copyCode(active.code)
    setCopied(true)
    toast(tv("copiedCode", { code: active.code }))
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <>
      <div className="sticky top-0 z-30 h-10 max-sm:h-9 bg-ink tone-ink max-md:in-data-booking:-z-1">
        <div className="shell flex h-full items-center justify-between gap-3 text-caption">
          <a
            href={links.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="control inline-flex h-full min-w-0 items-center gap-2 text-white transition-[color] duration-150 hover:text-sun"
          >
            <MessageCircleIcon aria-hidden="true" className="size-4 shrink-0 text-brand" strokeWidth={2} absoluteStrokeWidth />
            <span className="truncate max-sm:hidden">{t("ask")}</span>
            <span className="truncate sm:hidden">{t("chat")}</span>
          </a>

          <div className="flex shrink-0 items-center gap-4">
          {active ? (
            <div
              className="flex shrink-0 items-center gap-2.5"
              onPointerEnter={() => setPaused(true)}
              onPointerLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
            >
              <span className="text-ink-soft max-md:hidden">{t("codeHint")}</span>
              <button
                type="button"
                onClick={() => void handleQuickCopy()}
                aria-label={t("copyCode", { code: active.code, percent: active.percent })}
                className="control relative inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full bg-sun before:absolute before:-inset-y-1.5 before:inset-x-0 px-3 text-caption font-semibold text-ink transition-[opacity,scale] duration-150 hover:opacity-95 active:scale-[0.96]"
              >
                <span className="tnum inline-grid items-center justify-items-center whitespace-nowrap">
                  {coupons.map((coupon, i) => {
                    const current = i === index
                    return (
                      <span
                        key={coupon.code}
                        aria-hidden={!current || undefined}
                        className={
                          current
                            ? "col-start-1 row-start-1 opacity-100 transition-opacity duration-200"
                            : "pointer-events-none invisible col-start-1 row-start-1 opacity-0 select-none"
                        }
                      >
                        {coupon.code}
                        <span className="max-[359px]:hidden"> · {coupon.percent}%</span>
                      </span>
                    )
                  })}
                </span>
                {copied ? (
                  <CheckIcon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                ) : (
                  <CopyIcon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2} absoluteStrokeWidth />
                )}
              </button>
            </div>
          ) : null}
          <LanguageLink className="min-h-8 px-1 text-white transition-[color] duration-150 hover:text-sun max-sm:hidden" />
          </div>
        </div>
      </div>

      {showAnnouncement ? (
        <aside aria-label={t("announcement")} className="relative z-20 bg-sun text-ink">
          <div className="shell flex min-h-11 max-sm:min-h-10 items-center justify-between gap-3 py-1.5 text-caption">
            <div className="flex min-w-0 items-center gap-x-3.5 gap-y-3 max-md:h-7 max-md:flex-1 max-md:flex-wrap max-md:content-start max-md:overflow-clip max-md:*:leading-6">
              {shown ? (
                <>
                  <span className="shrink-0 rounded-full bg-ink px-2.5 py-0.5 text-caption font-semibold text-white">{shown.name}</span>
                  <span className="min-w-0 truncate font-medium max-md:hidden">{shown.text}</span>
                  {saving > 0 ? (
                    <span className="font-medium whitespace-nowrap md:hidden">
                      {t.rich("campaignSave", { percent: saving, num: (chunks) => <strong className="tnum">{chunks}</strong> })}
                    </span>
                  ) : null}
                </>
              ) : (
                <>
                  <span className="shrink-0 rounded-full bg-ink px-2.5 py-0.5 text-caption font-semibold text-white max-sm:hidden">{t("promo")}</span>
                  <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
                    <ProductGlyph kind="wifi" className="size-5 shrink-0 max-[359px]:hidden" />
                    {t.rich("wifi", { amount: rupiah(maxWifi), hide: (chunks) => <span className="max-[359px]:hidden">{chunks}</span>, money: (chunks) => <strong className="tnum">{chunks}</strong> })}
                  </span>
                  <span aria-hidden="true" className="h-3.5 w-px bg-ink/25 max-md:hidden" />
                  <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap max-md:hidden">
                    <ProductGlyph kind="esim" className="size-5 shrink-0" />
                    {t.rich("esim", { amount: rupiah(maxEsim), money: (chunks) => <strong className="tnum">{chunks}</strong> })}
                  </span>
                </>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onPointerEnter={() => void loadVouchers()}
                onFocus={() => void loadVouchers()}
                onClick={() => setVoucherOpen(true)}
                className="control relative inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-ink px-3 text-caption font-semibold text-white transition-[opacity,scale] duration-150 before:absolute before:-inset-y-2 before:inset-x-0 hover:opacity-90 active:scale-[0.96]"
              >
                <span className="max-sm:hidden">{t("seeVouchers")}</span>
                <span className="sm:hidden">{t("vouchers")}</span>
                <ArrowRightIcon aria-hidden="true" className="size-3.5" strokeWidth={2} absoluteStrokeWidth />
              </button>
              <button
                type="button"
                onClick={() => setShowAnnouncement(false)}
                aria-label={t("close")}
                className="-my-2 -mr-3 grid size-11 cursor-pointer place-items-center rounded-full text-ink/75 transition-[color,scale] duration-150 hover:text-ink active:scale-[0.96]"
              >
                <XIcon aria-hidden="true" className="size-4" strokeWidth={2} absoluteStrokeWidth />
              </button>
            </div>
          </div>
        </aside>
      ) : null}

      {voucherOpened ? <VoucherSheet open={voucherOpen} onOpenChange={setVoucherOpen} /> : null}
    </>
  )
}
