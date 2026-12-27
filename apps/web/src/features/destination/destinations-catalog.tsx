"use client"

import { destinations, destinationsIn, offerFor, popularDestinations, regions } from "@rent/catalog"
import type { ProductKind } from "@rent/domain"
import { Chips, Note, keyClass } from "@rent/ui"
import { Link } from "@/i18n/navigation"
import { useLocal } from "@/i18n/local"
import { useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useMemo, useState } from "react"
import { PlaceIcon } from "@/components/place-icon"
import { placeOf } from "@/content/places"
import { ProductShelf } from "@/features/booking/product-tabs"
import { SectionTitle } from "@/features/home/section-title"
import { useProductWords } from "@/lib/product"

const PAGE = 24

function RegionFromAddress({ onChange }: { readonly onChange: (region: string) => void }) {
  const wanted = useSearchParams().get("kawasan")
  useEffect(() => onChange(regions.find(({ id }) => id === wanted)?.id ?? "semua"), [wanted, onChange])
  return null
}

export function DestinationsCatalog() {
  const t = useTranslations("destination.catalog")
  const local = useLocal()
  const { say, rupiah, language } = local
  const { productName, priceText } = useProductWords()
  const [product, setProduct] = useState<ProductKind>("wifi")
  const [region, setRegion] = useState("semua")
  const [limit, setLimit] = useState(PAGE)

  const popular = popularDestinations.slice(0, 6)

  const filtered = useMemo(() => {
    const base = region === "semua" ? destinations : destinationsIn(region)
    return base
      .filter((d) => d.products.includes(product))
      .slice()
      .sort((a, b) => Number(offerFor(b.slug, product) !== undefined) - Number(offerFor(a.slug, product) !== undefined) || say(a).name.localeCompare(say(b).name, language))
  }, [product, region, say, language])

  return (
    <>
      <Suspense>
        <RegionFromAddress onChange={setRegion} />
      </Suspense>
      <section aria-labelledby="populer-katalog" className="shell pt-12">
        <SectionTitle id="populer-katalog">{t("popular")}</SectionTitle>
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
          {popular.map((dest) => {
            const offer = offerFor(dest.slug, product)
            return (
              <li key={dest.slug}>
                <Link
                  href={`/ke/${dest.slug}`}
                  className="group grid justify-items-center rounded text-center"
                >
                  <PlaceIcon slug={dest.slug} code={dest.code} className="w-32" />
                  <span className="font-semibold">{say(dest).name}</span>
                  <span className="tnum text-small text-ink-soft">{offer ? t("from", { price: priceText(offer.from, product) }) : t("askPrice")}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="semua-destinasi" className="pt-16 pb-24">
        <div className="shell">
        <SectionTitle id="semua-destinasi" aside={<span className="tnum text-small text-ink-soft">{t("count", { count: filtered.length })}</span>}>
          {t("all")}
        </SectionTitle>

        <div className="mt-5 grid gap-4">
          <ProductShelf value={product} onValueChange={setProduct} solo />
          <Chips
            scroll
            label={t("filterRegion")}
            value={region}
            onValueChange={(next) => {
              setRegion(next)
              setLimit(PAGE)
            }}
            options={[{ value: "semua" as const, label: t("allRegions") }, ...regions.map((r) => ({ value: r.id, label: say(r).name }))]}
          />
        </div>

        {filtered.length === 0 ? (
          <Note className="mt-8" title={t("noneTitle")} text={t("noneText")}>
            <button
              type="button"
              onClick={() => {
                setRegion("semua")
              }}
              className={keyClass("white", "md")}
            >
              {t("showAll")}
            </button>
          </Note>
        ) : (
          <ul className="directory mt-5">
            {filtered.slice(0, limit).map((dest) => {
              const offer = offerFor(dest.slug, product)
              const place = placeOf(dest.slug)
              return (
                <li key={dest.slug} className="border-b border-line">
                  <Link
                    href={`/ke/${dest.slug}`}
                    className="group flex min-h-18 items-center gap-3.5 transition-[opacity] duration-150"
                  >
                    <PlaceIcon slug={dest.slug} code={dest.code} className="w-13" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{say(dest).name}</span>
                      <span className="block truncate text-caption text-ink-soft">
                        {place ? say(place).city : offer?.via ? t("via", { name: say(offer.via).name }) : dest.products.map((k) => productName[k]).join(", ")}
                      </span>
                    </span>
                    <span className="tnum shrink-0 text-right">
                      {offer ? (
                        <span className="block text-small font-semibold">
                          {rupiah(offer.from)}
                          {product === "wifi" ? <span className="block text-caption">{t("perDay")}</span> : null}
                        </span>
                      ) : (
                        <span className="text-caption font-medium">{t("askPrice")}</span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        {filtered.length > limit ? (
          <button type="button" onClick={() => setLimit(filtered.length)} className={keyClass("white", "md", "mt-8")}>
            {t("more", { count: filtered.length - limit })}
          </button>
        ) : null}
        </div>
      </section>
    </>
  )
}
