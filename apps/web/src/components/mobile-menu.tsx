"use client"

import { cheapestAnywhere, askConsultant, coupons, destinations, findDestination, links, popularSlugs, regions, startingPrice } from "@rent/catalog"
import { Mascot, Ribbon, cn, keyClass, useRising } from "@rent/ui"
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from "@ui-sdk/react/drawer"
import { ArrowRightIcon, ChevronLeftIcon, CircleHelpIcon, Globe2Icon, type LucideIcon, PackageSearchIcon, RotateCcwIcon, SearchIcon, UserIcon, XIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { useState } from "react"
import { useLocal } from "@/i18n/local"
import { Link } from "@/i18n/navigation"
import { photoOf, photos } from "@/content/photos"
import { accountLabel, useCurrentAccount } from "@/features/account/current"
import { useOpenAccount } from "@/features/account/open"
import type { Trip } from "@/features/booking/state"
import { useStartTrip } from "@/features/booking/use-start-trip"
import { finderAtom } from "@/features/search/state"
import { useSetAtom } from "@/lib/atoms"
import { couponsOf, inMenu, placesOf } from "@/lib/campaign"
import { productKinds, useProductWords } from "@/lib/product"
import { LanguageLink } from "./language-link"
import { Logo } from "./logo"
import { CardArrow, CardPhoto, pilgrimWays } from "./mega-menu"
import { PlaceIcon } from "./place-icon"
import { ProductGlyph, ProductObject } from "./product-object"
import { voucherOpenAtom } from "./top-bar"
import { VoucherTicket } from "./voucher-ticket"

const line = { strokeWidth: 2, absoluteStrokeWidth: true } as const

const Arrow = () => <ArrowRightIcon aria-hidden="true" className="size-5 shrink-0 text-brand-ink" {...line} />

const rowClass = "control flex min-h-13 w-full cursor-pointer items-center gap-3.5 px-4 text-left transition-[background-color] active:bg-brand-tint"

const RowBody = ({ icon: Icon, children, note }: { readonly icon: LucideIcon; readonly children: ReactNode; readonly note?: ReactNode }) => (
  <>
    <Icon aria-hidden="true" className="size-5.5 shrink-0 text-brand-ink" {...line} />
    <span className="min-w-0 flex-1 truncate">{children}</span>
    {note}
    <Arrow />
  </>
)

const PlaceList = ({ slugs, onPick }: { readonly slugs: ReadonlyArray<string>; readonly onPick: () => void }) => {
  const { say } = useLocal()
  const { priceText } = useProductWords()
  return (
    <ul className="-mx-1.5">
      {slugs.map((slug, i) => {
        const place = findDestination(slug)
        const from = startingPrice(slug, "wifi")
        return place ? (
          <li key={slug}>
            <Link href={`/ke/${slug}`} onClick={onPick} className="result active:bg-brand-tint">
              <PlaceIcon slug={slug} code={place.code} order={i} className="-my-1.5 w-13" />
              <span className="min-w-0 flex-1 truncate font-medium">{say(place).name}</span>
              {from ? <span className="tnum text-small font-semibold">{priceText(from, "wifi")}</span> : null}
            </Link>
          </li>
        ) : null
      })}
    </ul>
  )
}

export default function MobileMenu({ open, onOpenChange }: { readonly open: boolean; readonly onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("chrome.menu")
  const tMega = useTranslations("chrome.mega")
  const { formatDate, rupiah, say } = useLocal()
  const { priceText, productName } = useProductWords()
  const shown = useRising(open)
  const titles: Readonly<Record<string, string>> = { destinasi: t("destinations"), umrah: t("umrah") }
  const [panel, setPanel] = useState("root")
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setPanel("root")
  }
  const { start } = useStartTrip()
  const account = useCurrentAccount()
  const openAccount = useOpenAccount()
  const openVoucher = useSetAtom(voucherOpenAtom)
  const setFinder = useSetAtom(finderAtom)
  const [coupon] = coupons
  const campaign = inMenu()

  const close = () => onOpenChange(false)
  const then = (next: () => void) => () => {
    close()
    next()
  }
  const pick = (change: Partial<Trip>) => then(() => start(change))

  return (
    <Drawer open={shown} onOpenChange={(next) => onOpenChange(next)}>
      <DrawerBackdrop className="seek-scrim z-50" />
      <DrawerContent className="menu tone-plain fixed inset-x-0 bottom-0 z-50 flex h-[calc(100dvh-16px)] w-full! max-w-full flex-col overflow-hidden rounded-t-dock bg-white">
        <div className="mx-auto flex w-full max-w-xl shrink-0 items-center gap-3 px-4 pt-4 pb-3">
          {panel === "root" ? (
            <DrawerTitle className="flex flex-1 items-center">
              <Logo className="w-30 text-brand" />
              <span className="sr-only">{t("menu")}</span>
            </DrawerTitle>
          ) : (
            <>
              <button type="button" aria-label={t("back")} onClick={() => setPanel("root")} className="key key-white size-11 shrink-0">
                <ChevronLeftIcon aria-hidden="true" className="size-5" {...line} />
              </button>
              <DrawerTitle className="min-w-0 flex-1 truncate text-heading font-semibold">{panel === "acara" && campaign ? say(campaign).name : titles[panel]}</DrawerTitle>
            </>
          )}
          {panel === "root" ? <LanguageLink onPick={close} className={keyClass("white", "sm", "h-11 px-3.5!")} /> : null}
          <DrawerClose aria-label={t("close")} className="key key-white size-11 shrink-0">
            <XIcon aria-hidden="true" className="size-5" {...line} />
          </DrawerClose>
        </div>

        <div key={panel} data-panel={panel} className="menu-body min-h-0 flex-1 overflow-x-clip overflow-y-auto overscroll-contain">
          <div className="mx-auto grid w-full max-w-xl grid-cols-[minmax(0,1fr)] gap-4 px-4 pt-1 pb-6">
            {panel === "root" ? (
              <>
                <button type="button" onClick={then(() => setFinder("open"))} className="menu-seek">
                  <ProductObject name="suitcase" />
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block text-caption text-ink-soft">{t("destinationLabel")}</span>
                    <span className="control block">{t("where")}</span>
                  </span>
                  <span className="grid size-11 shrink-0 place-items-center rounded bg-brand text-on-brand">
                    <SearchIcon aria-hidden="true" className="size-5" {...line} />
                  </span>
                </button>

                <ul aria-label={t("products")} className="menu-board grid grid-cols-3">
                  {productKinds.map((kind) => (
                    <li key={kind}>
                      <button type="button" onClick={pick({ product: kind })} className="flex h-full w-full cursor-pointer flex-col items-center px-1 pt-3 pb-3.5 text-center transition-[background-color] active:bg-brand-tint">
                        <ProductGlyph kind={kind} className="size-15" />
                        <span className="control mt-1.5 block text-small">{productName[kind]}</span>
                        <span className="tnum mt-0.5 text-caption leading-snug font-semibold">{rupiah(cheapestAnywhere(kind) ?? 0)}</span>
                        <span className="text-caption leading-snug text-ink-soft">{kind === "wifi" ? t("perDay") : t("perPlan")}</span>
                      </button>
                    </li>
                  ))}
                </ul>

                {campaign ? (
                  <button type="button" onClick={() => setPanel("acara")} className="mega-card menu-card">
                    <CardPhoto photo={{ src: campaign.photo, focus: campaign.focus }} shape="beranda" />
                    <span className="mega-text tone-brand">
                      <span className="font-head-wide text-lead">{say(campaign).name}</span>
                      <span className="text-small">{say(campaign).text}</span>
                      <CardArrow />
                    </span>
                  </button>
                ) : null}

                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => setPanel("umrah")} className="mega-card menu-card">
                    <CardPhoto photo={{ src: photoOf("saudi-arabia"), focus: "60% 45%" }} shape="susur" />
                    <span className="mega-text tone-brand">
                      <span className="font-head-wide">{t("umrah")}</span>
                      <span className="text-caption">{t("makkahMadinah")}</span>
                      <CardArrow />
                    </span>
                  </button>
                  <Link href="/#ultra-5g" onClick={close} className="mega-card menu-card">
                    <CardPhoto photo={{ src: photos.potret, focus: "24% 40%", faces: "80% 62% at 52% 36%" }} shape="putar" />
                    <span className="mega-text tone-brand">
                      <span className="font-head-wide">{t("ultra")}</span>
                      <span className="text-caption">{t("ultraSeats")}</span>
                      <CardArrow />
                    </span>
                  </Link>
                </div>

                {coupon ? (
                  <button type="button" onClick={then(() => openVoucher(true))} className="voucher-ticket flex w-full cursor-pointer items-stretch text-left text-ink">
                    <span className="min-w-0 flex-1 py-3.5 pr-3 pl-5 leading-tight">
                      <span className="font-head-wide block">{t("voucherTitle")}</span>
                      <span className="mt-1 block text-small">
                        {t.rich("voucherLine", { code: coupon.code, percent: coupon.percent, bold: (chunks) => <strong className="font-semibold">{chunks}</strong> })}
                      </span>
                    </span>
                    <span className="grid w-(--voucher-stub) shrink-0 content-center justify-items-center leading-tight">
                      <span className="font-head-wide tnum text-lead">{coupons.length}</span>
                      <span className="text-caption font-semibold">{t("codes")}</span>
                    </span>
                  </button>
                ) : null}

                <ul aria-label={t("more")} className="menu-board">
                  <li>
                    <button type="button" onClick={() => setPanel("destinasi")} className={rowClass}>
                      <RowBody icon={Globe2Icon}>{t("allDestinations", { count: destinations.length })}</RowBody>
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={then(openAccount)} className={rowClass}>
                      <RowBody icon={UserIcon}>{account ? t("accountLabel", { label: accountLabel(account) }) : t("signIn")}</RowBody>
                    </button>
                  </li>
                  {(
                    [
                      [PackageSearchIcon, t("track"), "/pesanan"],
                      [RotateCcwIcon, t("stay"), "/#jadwal"],
                      [CircleHelpIcon, t("faq"), "/#bantuan"],
                    ] as const
                  ).map(([icon, label, href]) => (
                    <li key={href}>
                      <Link href={href} onClick={close} className={rowClass}>
                        <RowBody icon={icon}>{label}</RowBody>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            {panel === "destinasi" ? (
              <>
                <Link href="/destinasi" onClick={close} className="inked field-brand tone-brand relative flex items-center gap-4 overflow-clip rounded-board p-4">
                  <Ribbon tone="brand" shape="beranda" run="diam" />
                  <span className="font-head-wide relative flex-1 text-lead">{t("allDestinations", { count: destinations.length })}</span>
                  <ArrowRightIcon aria-hidden="true" className="relative size-5 shrink-0" {...line} />
                </Link>
                <section aria-labelledby="menu-ramai">
                  <h3 id="menu-ramai" className="mb-1 text-small font-semibold text-ink-soft">
                    {t("popular")}
                  </h3>
                  <PlaceList slugs={popularSlugs} onPick={close} />
                </section>
                <section aria-labelledby="menu-kawasan">
                  <h3 id="menu-kawasan" className="mb-2.5 text-small font-semibold text-ink-soft">
                    {t("byRegion")}
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {regions.map((region) => (
                      <li key={region.id}>
                        <Link href={`/destinasi?kawasan=${region.id}`} onClick={close} className="chip inline-flex items-center">
                          {say(region).name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            ) : null}

            {campaign && panel === "acara" ? (
              <>
                <p className="text-body">{t("campaignLine", { text: say(campaign).text, date: formatDate(campaign.until) })}</p>
                {couponsOf(campaign).map((voucher) => (
                  <VoucherTicket key={voucher.code} coupon={voucher} />
                ))}
                <section aria-labelledby="menu-acara">
                  <h3 id="menu-acara" className="mb-1 text-small font-semibold text-ink-soft">
                    {t("tripsIn")}
                  </h3>
                  <PlaceList slugs={placesOf(campaign)} onPick={close} />
                </section>
              </>
            ) : null}

            {panel === "umrah" ? (
              <>
                <Link href="/ke/saudi-arabia" onClick={close} className="mega-card min-h-52!">
                  <CardPhoto photo={{ src: photoOf("saudi-arabia"), focus: "60% 45%" }} shape="susur" />
                  <span className="mega-text tone-brand">
                    <span className="font-head-wide text-lead">{t("saudi")}</span>
                    <span className="text-small">{tMega("saudi")}</span>
                    <CardArrow />
                  </span>
                </Link>
                <ul aria-label={tMega("pilgrimTitle")} className="menu-board">
                  {pilgrimWays.map(([kind, text]) => (
                    <li key={kind}>
                      <button type="button" onClick={pick({ destination: "saudi-arabia", product: kind })} className={cn(rowClass, "min-h-17 font-normal!")}>
                        <ProductGlyph kind={kind} className="size-11" />
                        <span className="min-w-0 flex-1 py-2.5 leading-tight">
                          <span className="control block">{productName[kind]}</span>
                          <span className="block text-small text-ink-soft">{tMega(text)}</span>
                          <span className="tnum mt-0.5 block text-small font-semibold">{t("from", { price: priceText(startingPrice("saudi-arabia", kind) ?? 0, kind) })}</span>
                        </span>
                        <Arrow />
                      </button>
                    </li>
                  ))}
                </ul>
                <a href={askConsultant(tMega("askGroupMessage"))} target="_blank" rel="noreferrer" className={keyClass("white", "md", "w-full")}>
                  {t("askGroup")}
                </a>
              </>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <a href={links.whatsapp} target="_blank" rel="noreferrer" className={keyClass("sun", "md", "mx-auto w-full max-w-lg")}>
            <Mascot mood="calm" size={30} className="-my-1" />
            {t("consultant")}
          </a>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
