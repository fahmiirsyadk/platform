"use client"

import { cheapestAnywhere, askConsultant, destinations, findDestination, popularSlugs, productCards, regions, startingPrice } from "@rent/catalog"
import type { Campaign, ProductKind } from "@rent/domain"
import { Ribbon, type RibbonShape, cn } from "@rent/ui"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
} from "@ui-sdk/react/navigation-menu"
import { ArrowRightIcon, ChevronDownIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import Image from "next/image"
import { type CSSProperties, type ReactNode, useState } from "react"
import { useLocal } from "@/i18n/local"
import { Link, usePathname } from "@/i18n/navigation"
import { type Photo, photoOf, photos } from "@/content/photos"
import type { Trip } from "@/features/booking/state"
import { useStartTrip } from "@/features/booking/use-start-trip"
import { couponsOf, inMenu, placesOf, savingOf } from "@/lib/campaign"
import { useProductWords } from "@/lib/product"
import { PlaceIcon } from "./place-icon"
import { ProductGlyph } from "./product-object"
import { VoucherTicket } from "./voucher-ticket"

type Start = ReturnType<typeof useStartTrip>["start"]

interface MenuPhoto extends Photo {
  readonly faces?: string | undefined
}

const clearFaces = ({ faces }: MenuPhoto) => (faces ? ({ "--faces": faces } as CSSProperties) : undefined)

const productShape: Record<ProductKind, RibbonShape> = { wifi: "belok", esim: "susur", sim: "putar" }

const row = "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded px-3 py-1.5 text-left text-body leading-snug transition-[background-color] duration-100 hover:bg-fog"

function TripLink({ start, change, children, className = row }: { readonly start: Start; readonly change: Partial<Trip>; readonly children: ReactNode; readonly className?: string }) {
  const params = new URLSearchParams({ ...(change.product ? { produk: change.product } : {}), ...(change.destination ? { tujuan: change.destination } : {}) })
  return (
    <NavigationMenuLink
      href={`/?${params}`}
      closeOnSelect
      className={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        start(change)
      }}
    >
      {children}
    </NavigationMenuLink>
  )
}

function Side({ title, items }: { readonly title: string; readonly items: ReadonlyArray<{ readonly label: string; readonly href: string }> }) {
  return (
    <div className="mega-side">
      <h3 className="mega-title">{title}</h3>
      <ul>
        {items.map(({ label, href }) => (
          <li key={label}>
            <NavigationMenuLink render={<Link href={href} />} closeOnSelect className={row}>
              {label}
            </NavigationMenuLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

export const CardPhoto = ({ photo, shape }: { readonly photo: MenuPhoto; readonly shape: RibbonShape }) => (
  <span className="mega-photo" style={clearFaces(photo)}>
    <Image src={photo.src} alt="" fill sizes="360px" quality={90} className="object-cover" style={{ objectPosition: photo.focus }} />
    <Ribbon tone="brand" shape={shape} run="diam" />
  </span>
)

export const CardArrow = () => <ArrowRightIcon aria-hidden="true" className="mega-arrow" strokeWidth={2.5} absoluteStrokeWidth />

function Cover({ href, photo, title, text, shape }: { readonly shape: RibbonShape; readonly href: string; readonly photo: MenuPhoto; readonly title: string; readonly text: string }) {
  return (
    <NavigationMenuLink render={<Link href={href} />} closeOnSelect className="mega-card">
      <CardPhoto photo={photo} shape={shape} />
      <span className="mega-text tone-brand">
        <span className="font-head-wide text-lead">{title}</span>
        <span className="text-small">{text}</span>
        <CardArrow />
      </span>
    </NavigationMenuLink>
  )
}

function ProductsPanel({ start }: { readonly start: Start }) {
  const t = useTranslations("chrome.mega")
  const { say } = useLocal()
  const { priceText, productName } = useProductWords()
  const price = (from: number, kind: ProductKind) => t("from", { price: priceText(from, kind) })
  return (
    <div className="mega-grid">
      <div className="mega-cards">
        {productCards.map((card) => (
          <TripLink key={card.kind} start={start} change={{ product: card.kind }} className="mega-card">
            <CardPhoto photo={card.menu} shape={productShape[card.kind]} />
            <span className="mega-text tone-brand">
              <span className="font-head-wide text-lead">{productName[card.kind]}</span>
              <span className="text-small">{say(card).pitch}</span>
              <span className="mega-price tnum">{price(cheapestAnywhere(card.kind) ?? 0, card.kind)}</span>
              <ProductGlyph kind={card.kind} className="mega-glyph" />
            </span>
          </TripLink>
        ))}
      </div>
      <Side
        title={t("helpChoose")}
        items={[
          { label: t("perPerson"), href: "/#patungan" },
          { label: t("stay"), href: "/#jadwal" },
          { label: t("ultraModem"), href: "/#ultra-5g" },
          { label: t("faq"), href: "/#bantuan" },
        ]}
      />
    </div>
  )
}

const PlaceRows = ({ slugs }: { readonly slugs: ReadonlyArray<string> }) => {
  const t = useTranslations("chrome.mega")
  const { say } = useLocal()
  const { priceText } = useProductWords()
  const price = (from: number, kind: ProductKind) => t("from", { price: priceText(from, kind) })
  return (
    <ul className="grid grid-cols-2 gap-x-4">
      {slugs.map((slug, i) => {
        const dest = findDestination(slug)
        const from = startingPrice(slug, "wifi")
        if (!dest) return null
        return (
          <li key={slug}>
            <NavigationMenuLink render={<Link href={`/ke/${slug}`} />} closeOnSelect className={row}>
              <PlaceIcon slug={slug} code={dest.code} order={i} className="-my-1 w-13" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate font-medium">{say(dest).name}</span>
                {from ? <span className="tnum block text-caption whitespace-nowrap text-ink-soft">{price(from, "wifi")}</span> : null}
              </span>
            </NavigationMenuLink>
          </li>
        )
      })}
    </ul>
  )
}

function CampaignPanel({ campaign }: { readonly campaign: Campaign }) {
  const t = useTranslations("chrome.mega")
  const { formatDate, say } = useLocal()
  const shown = say(campaign)
  const vouchers = couponsOf(campaign)
  return (
    <div className={cn("mega-grid mega-grid-cover", vouchers.length > 0 && "mega-grid-vouchers")}>
      <Cover href="/destinasi" photo={{ src: campaign.photo, focus: campaign.focus }} title={shown.name} text={shown.text} shape="beranda" />
      <div>
        <h3 className="mega-title">{t("tripsIn")}</h3>
        <PlaceRows slugs={placesOf(campaign)} />
      </div>
      <div className="mega-side">
        <h3 className="mega-title">{t("until", { date: formatDate(campaign.until) })}</h3>
        <ul className="grid gap-3">
          {vouchers.map((coupon) => (
            <li key={coupon.code}>
              <VoucherTicket coupon={coupon} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function DestinationPanel() {
  const t = useTranslations("chrome.mega")
  const { say } = useLocal()
  return (
    <div className="mega-grid mega-grid-cover">
      <Cover href="/destinasi" photo={{ src: photos.lempar, focus: "50% 44%", faces: "78% 44% at 50% 56%" }} title={t("allDestinations", { count: destinations.length })} text={t("searchPlaces")} shape="beranda" />
      <div>
        <h3 className="mega-title">{t("popular")}</h3>
        <PlaceRows slugs={popularSlugs} />
      </div>
      <Side title={t("byRegion")} items={regions.slice(0, 6).map((region) => ({ label: say(region).name, href: `/destinasi?kawasan=${region.id}` }))} />
    </div>
  )
}

export const pilgrimWays = [["esim", "onePhone"], ["wifi", "familyGroup"], ["sim", "noEsim"]] as const

function UmrahPanel({ start }: { readonly start: Start }) {
  const t = useTranslations("chrome.mega")
  const { priceText, productName } = useProductWords()
  const price = (from: number, kind: ProductKind) => t("from", { price: priceText(from, kind) })
  return (
    <div className="mega-grid mega-grid-cover">
      <Cover href="/ke/saudi-arabia" photo={{ src: photoOf("saudi-arabia"), focus: "60% 50%" }} title={t("umrah")} text={t("saudi")} shape="susur" />
      <div>
        <h3 className="mega-title">{t("pilgrimTitle")}</h3>
        <ul>
          {pilgrimWays.map(([kind, text]) => (
            <li key={kind}>
              <TripLink start={start} change={{ destination: "saudi-arabia", product: kind }} className={cn(row, "min-h-17 gap-4")}>
                <ProductGlyph kind={kind} className="size-10" />
                <span className="flex-1 leading-tight">
                  <span className="block font-medium">{productName[kind]}</span>
                  <span className="block text-small text-ink-soft">{t(text)}</span>
                </span>
                <span className="tnum text-small font-semibold">{price(startingPrice("saudi-arabia", kind) ?? 0, kind)}</span>
              </TripLink>
            </li>
          ))}
        </ul>
      </div>
      <Side
        title={t("travelGroups")}
        items={[
          { label: t("askGroup"), href: askConsultant(t("askGroupMessage")) },
          { label: t("stay"), href: "/#jadwal" },
          { label: t("track"), href: "/pesanan" },
        ]}
      />
    </div>
  )
}

const pill = "tnum rounded-full bg-sun px-1.5 py-0.5 text-caption leading-tight font-semibold text-ink"

const triggerClass = (active: boolean) => cn("control flex min-h-11 cursor-pointer items-center gap-1.5 rounded px-3.5 text-small whitespace-nowrap transition-[color] duration-150 ease-out hover:text-brand-ink", active ? "text-brand-ink" : "text-ink")

export function MegaMenu() {
  const t = useTranslations("chrome.mega")
  const { say } = useLocal()
  const { start } = useStartTrip()
  const pathname = usePathname()
  const [open, setOpen] = useState<string | null>(null)
  const campaign = inMenu()

  const panels: ReadonlyArray<{ readonly value: string; readonly label: string; readonly current: boolean; readonly saving?: number; readonly body: ReactNode }> = [
    { value: "produk", label: t("products"), current: false, body: <ProductsPanel start={start} /> },
    { value: "destinasi", label: t("destinations"), current: pathname.startsWith("/destinasi") || (pathname.startsWith("/ke/") && pathname !== "/ke/saudi-arabia"), body: <DestinationPanel /> },
    { value: "umrah", label: t("umrah"), current: pathname === "/ke/saudi-arabia", body: <UmrahPanel start={start} /> },
    ...(campaign ? [{ value: "acara", label: say(campaign).name, current: false, saving: savingOf(campaign), body: <CampaignPanel campaign={campaign} /> }] : []),
  ]

  return (
    <>
      <NavigationMenu aria-label={t("main")} value={open} onValueChange={(next) => setOpen(typeof next === "string" ? next : null)} delay={80} closeDelay={160} closeOnSelect className="max-nav:hidden">
        <NavigationMenuList className="flex items-center gap-0.5">
          {panels.map(({ value, label, current, saving, body }) => (
            <NavigationMenuItem key={value} value={value}>
              <NavigationMenuTrigger data-current={current || undefined} className={cn(triggerClass(current || open === value), "pe-2.5")}>
                {label}
                {saving ? <span className={pill}>{saving}%</span> : null}
                <ChevronDownIcon aria-hidden="true" className={cn("size-4 opacity-70 transition-[rotate] duration-200 ease-out", open === value && "rotate-180")} strokeWidth={1.75} absoluteStrokeWidth />
              </NavigationMenuTrigger>
              <NavigationMenuContent className="mega-content">
                <div className="shell py-8">
                  {body}
                </div>
              </NavigationMenuContent>
            </NavigationMenuItem>
          ))}

          {campaign ? null : (
            <>
              <NavigationMenuItem>
                <NavigationMenuLink render={<Link href="/#ultra-5g" />} className={triggerClass(false)}>
                  {t("wifi")}
                  <span className={pill}>{t("fiveG")}</span>
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink render={<Link href="/#bantuan" />} className={triggerClass(false)}>
                  {t("help")}
                </NavigationMenuLink>
              </NavigationMenuItem>
            </>
          )}

          <NavigationMenuItem>
            <NavigationMenuLink render={<Link href="/pesanan" />} aria-current={pathname.startsWith("/pesanan") ? "page" : undefined} className={triggerClass(pathname.startsWith("/pesanan"))}>
              {t("track")}
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
        <NavigationMenuViewport className="mega" />
      </NavigationMenu>
      <div aria-hidden="true" data-open={open !== null || undefined} className="mega-scrim max-nav:hidden" />
    </>
  )
}
