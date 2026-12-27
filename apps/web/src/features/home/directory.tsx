"use client"

import { destinations, destinationsIn, findDestination, hasOffer, offerFor, popularDestinations, pricedSlugs, regions } from "@rent/catalog"
import type { Destination } from "@rent/domain"
import { Chips, Inked, textLinkClass } from "@rent/ui"
import { ArrowRightIcon } from "lucide-react"
import Image from "next/image"
import { KeyLink } from "@/components/key-link"
import { Link } from "@/i18n/navigation"
import { useTranslations } from "next-intl"
import { useMemo, useState } from "react"
import { ProductGlyph } from "@/components/product-object"
import { Flag } from "@/components/flag"
import { hasMiniature, PlaceIcon } from "@/components/place-icon"
import { personShot } from "@/content/people"
import { placeOf } from "@/content/places"
import { ProductShelf } from "@/features/booking/product-tabs"
import { tripAtom } from "@/features/booking/state"
import { useSettled } from "@/features/search/use-destination-search"
import { type Local, useLocal } from "@/i18n/local"
import { useAtom } from "@/lib/atoms"
import { productKinds, useProductWords } from "@/lib/product"
import { SectionTitle } from "./section-title"

const ROWS = 8

const others = ({ say, language }: Local) => pricedSlugs.flatMap((slug) => (popularDestinations.some((d) => d.slug === slug) ? [] : (findDestination(slug) ?? []))).sort((a, b) => say(a).name.localeCompare(say(b).name, language))

const sellable = (id: string) => destinationsIn(id).filter((d) => hasOffer(d.slug))

const sold = () => regions.filter(({ id }) => sellable(id).length >= 4)

function Face({ destination }: { readonly destination: Destination }) {
  const t = useTranslations("home.directory")
  const { say } = useLocal()
  const { slug, code } = destination
  const { name } = say(destination)
  const shot = personShot(`tujuan-${slug}`)
  const place = placeOf(slug)
  const city = place && say(place).city
  return (
    <Inked tone="brand" shape="belok" run="diam" className="fare-face">
      <div key={slug} className="fare-face-in">
        {shot ? (
          <>
            <Image src={shot.src} alt="" fill sizes="(width < 1024px) 100vw, 400px" className="fare-photo" />
            <PlaceIcon slug={slug} code={code} sharp="148px" className="fare-mini" />
          </>
        ) : hasMiniature(slug) ? (
          <Image src={`/places/${slug}-besar.webp`} alt="" width={880} height={880} sizes="340px" className="mini-white fare-statue" />
        ) : (
          <Flag code={code} className="fare-flag" />
        )}
        <div className="relative">
          <p className="display text-title">{name}</p>
          {city ? <p className="font-semibold">{city}</p> : null}
          <KeyLink href={`/ke/${slug}`} tone="sun" size="lg" className="mt-5">
            {t("seePlans")}
          </KeyLink>
        </div>
      </div>
    </Inked>
  )
}

export function Directory() {
  const t = useTranslations("home.directory")
  const local = useLocal()
  const { rupiah, say } = local
  const { productName } = useProductWords()
  const [trip, setTrip] = useAtom(tripAtom)
  const [region, setRegion] = useState("ramai")
  const [marked, setMarked] = useState<string | null>(null)

  const shown = useMemo(
    () =>
      region === "ramai"
        ? popularDestinations
        : region === "lain"
          ? others(local).slice(0, ROWS)
          : sellable(region)
            .sort((a, b) => Number(hasMiniature(b.slug)) - Number(hasMiniature(a.slug)) || say(a).name.localeCompare(say(b).name, local.language))
            .slice(0, ROWS),
    [region, local],
  )
  const resting = useSettled(marked, 120)
  const active = shown.find((d) => d.slug === resting) ?? shown[0]

  return (
    <section id="destinasi" aria-labelledby="judul-destinasi" className="band-top">
      <div className="shell">
        <SectionTitle
          id="judul-destinasi"
          script={t("script")}
          aside={
            <Link href="/destinasi" className={textLinkClass()}>
              {t("seeAll", { count: destinations.length })}
              <ArrowRightIcon aria-hidden="true" className="size-4" strokeWidth={2} absoluteStrokeWidth />
            </Link>
          }
        >
          {t("title")}
        </SectionTitle>
        <div className="mt-6">
          <Chips
            scroll
            label={t("filter")}
            value={region}
            onValueChange={setRegion}
            options={[{ value: "ramai", label: t("popular") }, { value: "lain", label: t("others") }, ...sold().map((item) => ({ value: item.id, label: say(item).name }))]}
          />
        </div>
        <div className="fare-board mt-5">
          {active ? <Face destination={active} /> : null}
          <div className="fare-list">
            <div className="md:hidden">
              <ProductShelf value={trip.product} onValueChange={(product) => setTrip({ ...trip, product, planId: null })} solo />
            </div>
            <table className="fare-table" data-kind={trip.product}>
              <caption className="sr-only">{t("caption")}</caption>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">{t("destination")}</span>
                  </th>
                  {productKinds.map((kind) => (
                    <th key={kind} scope="col" data-kind={kind}>
                      <ProductGlyph kind={kind} className="fare-glyph" />
                      <span className="control block text-small">{productName[kind]}</span>
                      <span className="block text-caption font-normal text-ink-soft">{kind === "wifi" ? t("fromDay") : t("fromPlan")}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((destination) => {
                  const { slug, code } = destination
                  const { name } = say(destination)
                  return (
                    <tr key={slug} data-active={active?.slug === slug || undefined} onPointerEnter={() => setMarked(slug)} onFocus={() => setMarked(slug)}>
                      <th scope="row">
                        <Link href={`/ke/${slug}`} className="fare-place">
                          <PlaceIcon slug={slug} code={code} className="-my-2 w-14 shrink-0" />
                          <span className="control min-w-0 leading-tight text-balance">{name}</span>
                        </Link>
                      </th>
                      {productKinds.map((kind) => {
                        const offer = offerFor(slug, kind)
                        const label = offer
                          ? kind === "wifi"
                            ? t("ariaFromDay", { product: productName[kind], name, price: rupiah(offer.from) })
                            : t("ariaFrom", { product: productName[kind], name, price: rupiah(offer.from) })
                          : t("ariaAsk", { product: productName[kind], name })
                        return (
                          <td key={kind} data-kind={kind}>
                            <Link href={`/ke/${slug}?produk=${kind}`} aria-label={label} className="fare-price tnum">
                              {offer ? rupiah(offer.from) : t("ask")}
                              {offer ? <span className="fare-unit">{kind === "wifi" ? t("perDay") : t("perPlan")}</span> : null}
                            </Link>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
